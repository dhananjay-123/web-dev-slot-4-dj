import type { Expr, Program, Stmt } from "./ast";
import { type OpResult, type Value, type World, WorldError } from "./world";

/** One moment of a run. The player can move back and forth between these. */
export interface Frame<S> {
  /** Block being run. */
  blockId?: string;
  kind: "block" | "look" | "act";
  /** Name of the world operation for `look` and `act`. */
  op?: string;
  focus: number[];
  /** World state after this moment. */
  state: S;
  vars: Readonly<Record<string, number>>;
}

export type StopReason = "too-long" | "hole" | "type" | "math" | "world";

export interface RunError {
  reason: StopReason;
  message: string;
  blockId?: string;
  focus: number[];
}

export interface RunResult<S> {
  frames: Frame<S>[];
  start: S;
  end: S;
  /** Looks plus actions: the cost of the algorithm. */
  steps: number;
  actions: number;
  error?: RunError;
}

export interface RunLimits {
  /** Hard stop for loops that never end. */
  maxFrames: number;
}

export const DEFAULT_LIMITS: RunLimits = { maxFrames: 4000 };

class Stop extends Error {
  constructor(readonly detail: RunError) {
    super(detail.message);
  }
}

/**
 * Runs a program to the end and records every moment. It is pure: no DOM, no
 * timers, no `eval`. The same program and input always give the same result.
 */
export function run<Input, S, Goal>(
  program: Program,
  world: World<Input, S, Goal>,
  input: Input,
  limits: RunLimits = DEFAULT_LIMITS,
): RunResult<S> {
  const start = world.create(input);
  const ops = new Map(world.ops.map((op) => [op.name, op]));
  const frames: Frame<S>[] = [];
  let state = start;
  let vars: Record<string, number> = {};
  let steps = 0;
  let actions = 0;
  // Loops with empty bodies, or whose condition is free, record few frames.
  // Counting every evaluation as well keeps those bounded too.
  let ticks = 0;

  function stop(reason: StopReason, message: string, blockId?: string, focus: number[] = []): never {
    throw new Stop({ reason, message, blockId, focus });
  }

  function tick(blockId?: string) {
    ticks += 1;
    if (ticks > limits.maxFrames * 10 || frames.length >= limits.maxFrames) {
      stop("too-long", "This never finishes! Check when your loop should stop.", blockId);
    }
  }

  function record(kind: Frame<S>["kind"], blockId?: string, op?: string, focus: number[] = []) {
    frames.push({ kind, blockId, op, focus, state, vars });
  }

  function call(node: { id?: string; call: string; args?: Expr[] }, parentId?: string): Value | undefined {
    const blockId = node.id ?? parentId;
    const op = ops.get(node.call);
    if (!op) stop("world", `"${node.call}" doesn't exist in this world.`, blockId);
    const given = node.args ?? [];
    const args = op.args.map((_, i) => num(given[i] ?? { hole: true }, blockId));
    tick(blockId);
    let result: OpResult<S>;
    try {
      result = op.run(state, args);
    } catch (e) {
      if (e instanceof WorldError) stop("world", e.message, blockId, e.focus);
      throw e;
    }
    state = result.state;
    if (!op.silent) {
      steps += 1;
      if (op.kind === "action") actions += 1;
      record(op.kind === "action" ? "act" : "look", blockId, op.name, result.focus);
    }
    return result.value;
  }

  function evaluate(e: Expr, parentId?: string): Value {
    if (typeof e === "number") return e;
    const id = e.id ?? parentId;
    tick(id);
    if ("hole" in e) stop("hole", "This block has an empty slot. Fill it in first.", id);
    if ("var" in e) return vars[e.var] ?? 0;
    if ("not" in e) return !bool(e.not, id);
    if ("call" in e) {
      const value = call(e, parentId);
      if (value === undefined) stop("type", "This block doesn't give back a value.", id);
      return value;
    }
    // `and` / `or` skip the right side when the left side already decides.
    if (e.op === "and") return bool(e.a, id) && bool(e.b, id);
    if (e.op === "or") return bool(e.a, id) || bool(e.b, id);
    const a = num(e.a, id);
    const b = num(e.b, id);
    switch (e.op) {
      case "+": return finite(a + b, id);
      case "-": return finite(a - b, id);
      case "*": return finite(a * b, id);
      case "/":
        if (b === 0) stop("math", "You can't divide by zero.", id);
        // Whole-number division, because places are whole numbers.
        return finite(Math.floor(a / b), id);
      case "<": return a < b;
      case "<=": return a <= b;
      case "==": return a === b;
      case "!=": return a !== b;
      case ">=": return a >= b;
      case ">": return a > b;
    }
  }

  function finite(n: number, id?: string): number {
    if (!Number.isSafeInteger(n)) stop("math", "That number got far too big.", id);
    return n;
  }

  function num(e: Expr, id?: string): number {
    const v = evaluate(e, id);
    if (typeof v !== "number") stop("type", "This slot needs a number.", id);
    return v;
  }

  function bool(e: Expr, id?: string): boolean {
    const v = evaluate(e, id);
    if (typeof v !== "boolean") stop("type", "This slot needs a yes-or-no question.", id);
    return v;
  }

  function assign(name: string, value: number) {
    vars = { ...vars, [name]: value };
  }

  function block(stmts: Stmt[]) {
    for (const s of stmts) exec(s);
  }

  function exec(s: Stmt) {
    tick(s.id);
    switch (s.do) {
      case "repeat": {
        const times = num(s.times, s.id);
        for (let k = 0; k < times; k++) {
          tick(s.id);
          record("block", s.id);
          block(s.body);
        }
        return;
      }
      case "count": {
        const from = num(s.from, s.id);
        const to = num(s.to, s.id);
        for (let k = from; k <= to; k++) {
          tick(s.id);
          assign(s.var, k);
          record("block", s.id);
          block(s.body);
        }
        return;
      }
      case "while":
        while (bool(s.cond, s.id)) {
          tick(s.id);
          record("block", s.id);
          block(s.body);
        }
        return;
      case "if":
        block(bool(s.cond, s.id) ? s.then : (s.else ?? []));
        return;
      case "set":
        assign(s.var, num(s.value, s.id));
        record("block", s.id);
        return;
      case "change":
        assign(s.var, finite((vars[s.var] ?? 0) + num(s.by, s.id), s.id));
        record("block", s.id);
        return;
      case "call":
        call(s);
        return;
    }
  }

  let error: RunError | undefined;
  try {
    block(program);
  } catch (e) {
    if (!(e instanceof Stop)) throw e;
    error = e.detail;
  }
  return { frames, start, end: state, steps, actions, error };
}

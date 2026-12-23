import {
  ARITHMETIC_OPS, COMPARE_OPS, LOGIC_OPS,
  type ArithmeticOp, type CompareOp, type Expr, type LogicOp, type Program, type Stmt,
} from "@/engine/ast";

/**
 * Converts between Blockly's saved JSON and our program format. Works on plain
 * data and never imports Blockly, so it can be tested without a browser.
 */
export interface BlockJson {
  type: string;
  id?: string;
  x?: number;
  y?: number;
  deletable?: boolean;
  fields?: Record<string, unknown>;
  inputs?: Record<string, { block?: BlockJson; shadow?: BlockJson }>;
  next?: { block?: BlockJson };
}

export interface WorkspaceJson {
  blocks?: { languageVersion: number; blocks: BlockJson[] };
}

export const START = "ab_start";
/** World operations become blocks named `op_<name>`. */
export const OP_PREFIX = "op_";

const CALL_ARG = (i: number) => `ARG${i}`;

// ---------- Blockly to program ----------

/** Reads the stack under the start block. Loose blocks are ignored. */
export function toProgram(workspace: WorkspaceJson): Program {
  const start = workspace.blocks?.blocks.find((b) => b.type === START);
  return stack(start?.next?.block);
}

function stack(first?: BlockJson): Stmt[] {
  const out: Stmt[] = [];
  for (let b = first; b; b = b.next?.block) out.push(statement(b));
  return out;
}

function slot(b: BlockJson, name: string): Expr {
  const input = b.inputs?.[name];
  const child = input?.block ?? input?.shadow;
  return child ? expression(child) : { id: b.id, hole: true };
}

const field = (b: BlockJson, name: string) => String(b.fields?.[name] ?? "");
const body = (b: BlockJson, name: string) => stack(b.inputs?.[name]?.block);

/** Operations without slots, like `students`, have no `args` at all. */
function args(b: BlockJson): { args?: Expr[] } {
  const count = Object.keys(b.inputs ?? {}).reduce((n, key) => {
    const m = /^ARG(\d+)$/.exec(key);
    return m ? Math.max(n, Number(m[1]) + 1) : n;
  }, 0);
  return count ? { args: Array.from({ length: count }, (_, i) => slot(b, CALL_ARG(i))) } : {};
}

function statement(b: BlockJson): Stmt {
  const id = b.id;
  switch (b.type) {
    case "ab_repeat":
      return { id, do: "repeat", times: slot(b, "TIMES"), body: body(b, "DO") };
    case "ab_count":
      return { id, do: "count", var: field(b, "VAR"), from: slot(b, "FROM"), to: slot(b, "TO"), body: body(b, "DO") };
    case "ab_while":
      return { id, do: "while", cond: slot(b, "COND"), body: body(b, "DO") };
    case "ab_if":
      return { id, do: "if", cond: slot(b, "COND"), then: body(b, "THEN") };
    case "ab_if_else":
      return { id, do: "if", cond: slot(b, "COND"), then: body(b, "THEN"), else: body(b, "ELSE") };
    case "ab_set":
      return { id, do: "set", var: field(b, "VAR"), value: slot(b, "VALUE") };
    case "ab_change":
      return { id, do: "change", var: field(b, "VAR"), by: slot(b, "BY") };
  }
  if (b.type.startsWith(OP_PREFIX)) return { id, do: "call", call: b.type.slice(OP_PREFIX.length), ...args(b) };
  throw new Error(`Unknown statement block: ${b.type}`);
}

function expression(b: BlockJson): Expr {
  const id = b.id;
  switch (b.type) {
    case "ab_number":
      return Number(b.fields?.NUM ?? 0);
    case "ab_var":
      return { id, var: field(b, "VAR") };
    case "ab_not":
      return { id, not: slot(b, "A") };
    case "ab_math":
    case "ab_compare":
    case "ab_logic":
      return { id, op: field(b, "OP") as ArithmeticOp | CompareOp | LogicOp, a: slot(b, "A"), b: slot(b, "B") };
  }
  if (b.type.startsWith(OP_PREFIX)) return { id, call: b.type.slice(OP_PREFIX.length), ...args(b) };
  throw new Error(`Unknown value block: ${b.type}`);
}

// ---------- Program to Blockly ----------

export function toWorkspace(program: Program): WorkspaceJson {
  const start: BlockJson = { type: START, id: "start", x: 24, y: 24, deletable: false };
  const first = chain(program);
  if (first) start.next = { block: first };
  return { blocks: { languageVersion: 0, blocks: [start] } };
}

function chain(stmts: Stmt[]): BlockJson | undefined {
  return stmts.reduceRight<BlockJson | undefined>((next, s) => {
    const b = fromStatement(s);
    return next ? { ...b, next: { block: next } } : b;
  }, undefined);
}

type Inputs = NonNullable<BlockJson["inputs"]>;

export const numberShadow = (n: number): BlockJson => ({ type: "ab_number", fields: { NUM: n } });

/** Number slots keep a number underneath, so removing a block never leaves a gap. */
function numberInput(e: Expr, fallback = 1): Inputs[string] {
  if (typeof e === "number") return { shadow: numberShadow(e) };
  if ("hole" in e) return { shadow: numberShadow(fallback) };
  return { shadow: numberShadow(fallback), block: fromExpression(e) };
}

function boolInput(name: string, e: Expr): Inputs {
  return typeof e === "object" && "hole" in e ? {} : { [name]: { block: fromExpression(e) } };
}

function bodyInput(name: string, stmts: Stmt[]): Inputs {
  const block = chain(stmts);
  return block ? { [name]: { block } } : {};
}

const callInputs = (list: Expr[] = []): Inputs =>
  Object.fromEntries(list.map((a, i) => [CALL_ARG(i), numberInput(a, i + 1)]));

function fromStatement(s: Stmt): BlockJson {
  const base = s.id ? { id: s.id } : {};
  switch (s.do) {
    case "repeat":
      return { ...base, type: "ab_repeat", inputs: { TIMES: numberInput(s.times), ...bodyInput("DO", s.body) } };
    case "count":
      return {
        ...base,
        type: "ab_count",
        fields: { VAR: s.var },
        inputs: { FROM: numberInput(s.from), TO: numberInput(s.to), ...bodyInput("DO", s.body) },
      };
    case "while":
      return { ...base, type: "ab_while", inputs: { ...boolInput("COND", s.cond), ...bodyInput("DO", s.body) } };
    case "if":
      return {
        ...base,
        type: s.else ? "ab_if_else" : "ab_if",
        inputs: { ...boolInput("COND", s.cond), ...bodyInput("THEN", s.then), ...bodyInput("ELSE", s.else ?? []) },
      };
    case "set":
      return { ...base, type: "ab_set", fields: { VAR: s.var }, inputs: { VALUE: numberInput(s.value) } };
    case "change":
      return { ...base, type: "ab_change", fields: { VAR: s.var }, inputs: { BY: numberInput(s.by) } };
    case "call":
      return { ...base, type: OP_PREFIX + s.call, inputs: callInputs(s.args) };
  }
}

function fromExpression(e: Expr): BlockJson {
  if (typeof e === "number") return numberShadow(e);
  const base = e.id ? { id: e.id } : {};
  if ("hole" in e) throw new Error("A hole has no block.");
  if ("var" in e) return { ...base, type: "ab_var", fields: { VAR: e.var } };
  if ("not" in e) return { ...base, type: "ab_not", inputs: boolInput("A", e.not) };
  if ("call" in e) return { ...base, type: OP_PREFIX + e.call, inputs: callInputs(e.args) };
  const has = (ops: readonly string[]) => ops.includes(e.op);
  if (has(LOGIC_OPS)) {
    return { ...base, type: "ab_logic", fields: { OP: e.op }, inputs: { ...boolInput("A", e.a), ...boolInput("B", e.b) } };
  }
  const type = has(ARITHMETIC_OPS) ? "ab_math" : has(COMPARE_OPS) ? "ab_compare" : undefined;
  if (!type) throw new Error(`Unknown operator: ${e.op}`);
  return { ...base, type, fields: { OP: e.op }, inputs: { A: numberInput(e.a), B: numberInput(e.b) } };
}

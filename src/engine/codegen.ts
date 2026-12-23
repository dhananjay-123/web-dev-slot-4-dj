import type { Expr, Program, Stmt } from "./ast";

export type Language = "python" | "javascript";

/** Higher binds tighter. Used to add only the brackets that are needed. */
const RANK: Record<string, number> = {
  or: 1, and: 2, not: 3,
  "<": 4, "<=": 4, "==": 4, "!=": 4, ">=": 4, ">": 4,
  "+": 5, "-": 5, "*": 6, "/": 6,
};

function expression(e: Expr, lang: Language, outer = 0): string {
  if (typeof e === "number") return String(e);
  if ("hole" in e) return lang === "python" ? "..." : "/* empty */";
  if ("var" in e) return e.var;
  if ("call" in e) return `${e.call}(${(e.args ?? []).map((a) => expression(a, lang)).join(", ")})`;
  const js = lang === "javascript";
  if ("not" in e) {
    if (js) return `!${expression(e.not, lang, 9)}`;
    return wrap(`not ${expression(e.not, lang, RANK.not)}`, RANK.not < outer);
  }
  const rank = RANK[e.op];
  // Comparisons can't be chained, so both sides need brackets if equal.
  const left = expression(e.a, lang, rank === 4 ? rank + 1 : rank);
  const right = expression(e.b, lang, rank + 1);
  if (e.op === "/" && js) return `Math.floor(${expression(e.a, lang, rank)} / ${right})`;
  return wrap(`${left} ${symbol(e.op, js)} ${right}`, rank < outer);
}

function symbol(op: string, js: boolean): string {
  if (js) return { and: "&&", or: "||", "==": "===", "!=": "!==" }[op] ?? op;
  return op === "/" ? "//" : op;
}

function wrap(code: string, needed: boolean): string {
  return needed ? `(${code})` : code;
}

function plusOne(e: Expr, lang: Language): string {
  if (typeof e === "number") return String(e + 1);
  if (typeof e === "object" && "op" in e && e.op === "-" && e.b === 1) return expression(e.a, lang);
  return `${expression(e, lang, RANK["+"])} + 1`;
}

/** Turns a program into readable Python or JavaScript. */
export function generate(program: Program, lang: Language): string {
  const js = lang === "javascript";
  const lines: string[] = [];
  const declared = new Set<string>();
  let repeatDepth = 0;

  const emit = (depth: number, code: string) => lines.push((js ? "  " : "    ").repeat(depth) + code);

  function body(stmts: Stmt[], depth: number) {
    if (!stmts.length && !js) emit(depth, "pass");
    for (const s of stmts) statement(s, depth);
  }

  function braces(head: string, stmts: Stmt[], depth: number) {
    emit(depth, js ? `${head} {` : `${head}:`);
    body(stmts, depth + 1);
    if (js) emit(depth, "}");
  }

  function statement(s: Stmt, depth: number) {
    const x = (e: Expr, outer = 0) => expression(e, lang, outer);
    switch (s.do) {
      case "repeat": {
        const k = repeatDepth ? `_${repeatDepth}` : "_";
        repeatDepth += 1;
        braces(js ? `for (let ${k} = 0; ${k} < ${x(s.times, 5)}; ${k}++)` : `for _ in range(${x(s.times)})`, s.body, depth);
        repeatDepth -= 1;
        return;
      }
      case "count":
        braces(
          js
            ? `for (${s.var} = ${x(s.from)}; ${s.var} <= ${x(s.to, 5)}; ${s.var}++)`
            : `for ${s.var} in range(${x(s.from)}, ${plusOne(s.to, lang)})`,
          s.body,
          depth,
        );
        return;
      case "while":
        braces(js ? `while (${x(s.cond)})` : `while ${x(s.cond)}`, s.body, depth);
        return;
      case "if":
        emit(depth, js ? `if (${x(s.cond)}) {` : `if ${x(s.cond)}:`);
        body(s.then, depth + 1);
        if (s.else?.length) {
          emit(depth, js ? "} else {" : "else:");
          body(s.else, depth + 1);
        }
        if (js) emit(depth, "}");
        return;
      case "set":
        emit(depth, `${s.var} = ${x(s.value)}${js ? ";" : ""}`);
        return;
      case "change":
        emit(depth, `${s.var} += ${x(s.by)}${js ? ";" : ""}`);
        return;
      case "call":
        emit(depth, `${s.call}(${(s.args ?? []).map((a) => x(a)).join(", ")})${js ? ";" : ""}`);
        return;
    }
  }

  // Variables start at 0 in the game and live for the whole program, so
  // declare them up front instead of inside loops.
  collectVars(program, declared);
  if (js && declared.size) emit(0, `let ${[...declared].map((v) => `${v} = 0`).join(", ")};`);
  if (!js) for (const v of readBeforeSet(program)) emit(0, `${v} = 0`);
  for (const s of program) statement(s, 0);
  return lines.join("\n");
}

function visitExpr(e: Expr, onVar: (name: string) => void) {
  if (typeof e === "number") return;
  if ("var" in e) onVar(e.var);
  else if ("not" in e) visitExpr(e.not, onVar);
  else if ("call" in e) e.args?.forEach((a) => visitExpr(a, onVar));
  else if ("op" in e) {
    visitExpr(e.a, onVar);
    visitExpr(e.b, onVar);
  }
}

function collectVars(stmts: Stmt[], into: Set<string>) {
  const add = (v: string) => void into.add(v);
  for (const s of stmts) {
    if ("var" in s) add(s.var);
    if ("times" in s) visitExpr(s.times, add);
    if ("from" in s) [s.from, s.to].forEach((e) => visitExpr(e, add));
    if ("cond" in s) visitExpr(s.cond, add);
    if ("value" in s) visitExpr(s.value, add);
    if ("by" in s) visitExpr(s.by, add);
    if (s.do === "call") s.args?.forEach((e) => visitExpr(e, add));
    if ("body" in s) collectVars(s.body, into);
    if (s.do === "if") {
      collectVars(s.then, into);
      collectVars(s.else ?? [], into);
    }
  }
}

/** Python needs `x = 0` for variables that aren't clearly set first. */
function readBeforeSet(program: Program): string[] {
  const all = new Set<string>();
  collectVars(program, all);
  const seen = new Set<string>();
  for (const s of program) {
    if (s.do === "set" && !seen.has(s.var)) {
      const read = new Set<string>();
      visitExpr(s.value, (v) => read.add(v));
      if (!read.has(s.var)) all.delete(s.var);
    }
    collectVars([s], seen);
  }
  // Loop counters that are only used inside their own loop are set by it.
  for (const v of [...all]) if (onlyInsideOwnLoop(program, v)) all.delete(v);
  return [...all];
}

function onlyInsideOwnLoop(stmts: Stmt[], name: string): boolean {
  return stmts.every((s) => {
    const used = new Set<string>();
    collectVars([s], used);
    if (!used.has(name)) return true;
    if (s.do === "count" && s.var === name) {
      const range = new Set<string>();
      [s.from, s.to].forEach((e) => visitExpr(e, (v) => range.add(v)));
      return !range.has(name);
    }
    if (s.do === "if") {
      const cond = new Set<string>();
      visitExpr(s.cond, (v) => cond.add(v));
      return !cond.has(name) && onlyInsideOwnLoop(s.then, name) && onlyInsideOwnLoop(s.else ?? [], name);
    }
    if ("body" in s) {
      const head = new Set<string>();
      collectVars([{ ...s, body: [] }], head);
      return !head.has(name) && onlyInsideOwnLoop(s.body, name);
    }
    return false;
  });
}

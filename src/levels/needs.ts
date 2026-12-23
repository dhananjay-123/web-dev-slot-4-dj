import type { Program } from "@/engine/ast";

/** Names of the toolbox blocks a program uses. */
export function needs(program: Program) {
  const blocks = new Set<string>();
  const ops = new Set<string>();
  const vars = new Set<string>();
  JSON.stringify(program, (key, value) => {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      if (value.do === "if") blocks.add(value.else ? "if_else" : "if");
      else if (value.do && value.do !== "call") blocks.add(value.do);
      if (value.call) ops.add(value.call);
      if (value.var) {
        vars.add(value.var);
        if (!value.do) blocks.add("var");
      }
      if ("not" in value) blocks.add("not");
      if (value.op) blocks.add(["and", "or"].includes(value.op) ? "logic" : "+-*/".includes(value.op) ? "math" : "compare");
    }
    return value;
  });
  return { blocks, ops, vars };
}

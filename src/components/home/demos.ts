import type { Expr, Program } from "@/engine/ast";
import type { RowInput } from "@/engine/worlds/row";
import { MATERIALS } from "../scene/art";

export interface Demo {
  name: string;
  line: string;
  input: RowInput;
  program: Program;
}

const i: Expr = { var: "i" };
const j: Expr = { var: "j" };
const best: Expr = { var: "best" };
const n: Expr = { call: "students" };
const minus = (a: Expr, b: Expr): Expr => ({ op: "-", a, b });
const plus = (a: Expr, b: Expr): Expr => ({ op: "+", a, b });

/** Short programs for the home page, run by the same engine as the game. */
export const DEMOS: Demo[] = [
  {
    name: "Bubble sort",
    line: "Big numbers float to the end, one swap at a time.",
    input: { values: [5, 2, 6, 1, 4, 3] },
    program: [{ do: "count", var: "j", from: 1, to: minus(n, 1), body: [
      { do: "count", var: "i", from: 1, to: minus(n, j), body: [
        { do: "if", cond: { call: "bigger", args: [i, plus(i, 1)] }, then: [{ do: "call", call: "swap", args: [i, plus(i, 1)] }] }] }] }],
  },
  {
    name: "Selection sort",
    line: "Find the smallest, put it in place, repeat.",
    input: { values: [4, 6, 2, 5, 1, 3] },
    program: [{ do: "count", var: "i", from: 1, to: minus(n, 1), body: [
      { do: "set", var: "best", value: i },
      { do: "count", var: "j", from: plus(i, 1), to: n, body: [
        { do: "if", cond: { call: "bigger", args: [best, j] }, then: [{ do: "set", var: "best", value: j }] }] },
      { do: "call", call: "swap", args: [i, best] }] }],
  },
  {
    name: "Linear search",
    line: "Uncover every number until the wanted one turns up.",
    input: { values: [18, 42, 7, 31, 25, 12], hidden: true, target: 25 },
    program: [{ do: "set", var: "i", value: 1 },
      { do: "while", cond: { op: "!=", a: { call: "number_at", args: [i] }, b: { call: "target" } }, body: [{ do: "change", var: "i", by: 1 }] },
      { do: "call", call: "pick", args: [i] }],
  },
  {
    name: "Reverse",
    line: "Swap the two ends and walk to the middle.",
    input: { values: [1, 2, 3, 4, 5, 6] },
    program: [{ do: "count", var: "i", from: 1, to: { op: "/", a: n, b: 2 }, body: [
      { do: "call", call: "swap", args: [i, plus(minus(n, i), 1)] }] }],
  },
];

export const demoColor = (k: number) => MATERIALS[[3, 6, 7, 8][k % 4]].base[0];

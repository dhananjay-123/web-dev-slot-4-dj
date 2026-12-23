import { expect, it } from "vitest";
import type { Expr, Program } from "@/engine/ast";
import { judge } from "@/engine/judge";
import { worlds } from "@/engine/worlds";
import { loadPacks } from "./load";

/** The contest pack is about speed: a slow program with the right answer must fail for being slow. */
const v = (name: string): Expr => ({ var: name });
const at = (seat: Expr): Expr => ({ call: "number_at", args: [seat] });
const plus = (a: Expr, b: Expr): Expr => ({ op: "+", a, b });
const n: Expr = { call: "students" };
const target: Expr = { call: "target" };

const slow: [string, string, Program][] = [
  ["halve-it", "checking one by one", [
    { do: "set", var: "lo", value: 1 },
    { do: "while", cond: { op: "!=", a: at(v("lo")), b: target }, body: [{ do: "set", var: "lo", value: plus(v("lo"), 1) }] },
    { do: "call", call: "pick", args: [v("lo")] }]],
  ["perfect-pair", "trying every pair", [
    { do: "count", var: "a", from: 1, to: { op: "-", a: n, b: 1 }, body: [
      { do: "count", var: "b", from: plus(v("a"), 1), to: n, body: [
        { do: "if", cond: { op: "==", a: plus(at(v("a")), at(v("b"))), b: target }, then: [{ do: "call", call: "pick_two", args: [v("a"), v("b")] }] }] }] }]],
  ["best-three", "adding from scratch", [
    { do: "set", var: "best", value: 0 },
    { do: "count", var: "i", from: 3, to: n, body: [
      { do: "set", var: "total", value: plus(plus(at(v("i")), at({ op: "-", a: v("i"), b: 1 })), at({ op: "-", a: v("i"), b: 2 })) },
      { do: "if", cond: { op: ">", a: v("total"), b: v("best") }, then: [{ do: "set", var: "best", value: v("total") }] }] },
    { do: "call", call: "answer", args: [v("best")] }]],
  ["slide-into-place", "bubble sort", [
    { do: "count", var: "j", from: 1, to: { op: "-", a: n, b: 1 }, body: [
      { do: "count", var: "i", from: 1, to: { op: "-", a: n, b: v("j") }, body: [
        { do: "if", cond: { call: "bigger", args: [v("i"), plus(v("i"), 1)] }, then: [{ do: "call", call: "swap", args: [v("i"), plus(v("i"), 1)] }] }] }] }]],
];

it.each(slow)("%s: %s is right but too slow", (slug, _, program) => {
  const level = loadPacks().flatMap((p) => p.levels).find((l) => l.slug === slug)!.file;
  const result = judge(program, worlds[level.world], level.goal, level.tests);
  expect(result.verdicts[result.firstFailure]).toMatchObject({ passed: false, reason: "looks" });
  // Nothing but speed is wrong with it.
  expect(judge(program, worlds[level.world], level.goal, level.tests.map(({ input }) => ({ input }))).passed).toBe(true);
});

import { describe, expect, it } from "vitest";
import type { Expr, Program, Stmt } from "./ast";
import { run } from "./interpreter";
import { row } from "./worlds/row";

const go = (program: Program, values = [3, 1, 2], limits?: { maxFrames: number }) =>
  run(program, row, { values }, limits);
const set = (value: Expr, name = "x"): Stmt => ({ do: "set", var: name, value });
const x = (program: Program) => go(program).frames.at(-1)?.vars.x;
const swap = (a: Expr, b: Expr): Stmt => ({ do: "call", call: "swap", args: [a, b] });

describe("values", () => {
  it.each([
    ["+", 9], ["-", 5], ["*", 14], ["/", 3],
  ] as const)("7 %s 2 = %i", (op, want) => {
    expect(x([set({ op, a: 7, b: 2 })])).toBe(want);
  });

  it.each([
    ["<", false], ["<=", true], ["==", true], ["!=", false], [">=", true], [">", false],
  ] as const)("2 %s 2 is %s", (op, want) => {
    const r = go([{ do: "if", cond: { op, a: 2, b: 2 }, then: [set(1)], else: [set(0)] }]);
    expect(r.frames.at(-1)?.vars.x).toBe(want ? 1 : 0);
  });

  it("skips the right side of and/or when the left side decides", () => {
    const broken: Expr = { call: "bigger", args: [99, 1] };
    const no: Expr = { op: ">", a: 1, b: 2 };
    expect(go([{ do: "if", cond: { op: "and", a: no, b: broken }, then: [] }]).error).toBeUndefined();
    expect(go([{ do: "if", cond: { op: "or", a: { not: no }, b: broken }, then: [] }]).error).toBeUndefined();
    expect(go([{ do: "if", cond: { op: "or", a: no, b: broken }, then: [] }]).error?.reason).toBe("world");
  });

  it("starts variables at 0", () => {
    expect(x([{ do: "change", var: "x", by: 4 }])).toBe(4);
  });
});

describe("loops", () => {
  it("counts both ends", () => {
    const r = go([{ do: "count", var: "i", from: 2, to: 4, body: [{ do: "change", var: "x", by: { var: "i" } }] }]);
    expect(r.frames.at(-1)?.vars).toEqual({ i: 4, x: 9 });
  });

  it("skips loops with nothing to do", () => {
    expect(go([{ do: "repeat", times: -3, body: [set(1)] }]).frames).toHaveLength(0);
    expect(go([{ do: "count", var: "i", from: 5, to: 1, body: [set(1)] }]).frames).toHaveLength(0);
  });

  it("runs while the answer is yes", () => {
    expect(x([{ do: "while", cond: { op: "<", a: { var: "x" }, b: 5 }, body: [{ do: "change", var: "x", by: 1 }] }])).toBe(5);
  });
});

describe("stopping safely", () => {
  const yes: Expr = { op: "==", a: 1, b: 1 };

  it.each<[string, Program]>([
    ["an endless while", [{ do: "while", cond: yes, body: [] }]],
    ["a huge repeat", [{ do: "repeat", times: 1_000_000_000, body: [] }]],
    ["nested empty loops", [{ do: "repeat", times: 1e9, body: [{ do: "repeat", times: 0, body: [] }] }]],
    ["an endless loop of free questions", [{ do: "while", cond: { op: ">", a: { call: "students" }, b: 0 }, body: [] }]],
  ])("stops %s", (_, program) => {
    const r = go(program);
    expect(r.error?.reason).toBe("too-long");
    expect(r.frames.length).toBeLessThanOrEqual(4000);
  });

  it("respects a custom limit", () => {
    expect(go([{ do: "while", cond: yes, body: [] }], [1, 2], { maxFrames: 10 }).frames).toHaveLength(10);
  });

  it.each<[string, Stmt, string]>([
    ["empty slots", { id: "b1", do: "while", cond: { id: "b1", hole: true }, body: [] }, "hole"],
    ["numbers used as questions", { id: "b1", do: "if", cond: 1, then: [] }, "type"],
    ["questions used as numbers", { id: "b1", do: "set", var: "x", value: { op: "<", a: 1, b: 2 } }, "type"],
    ["actions used as values", { id: "b1", do: "set", var: "x", value: { call: "swap", args: [1, 2] } }, "type"],
    ["missing arguments", { id: "b1", do: "call", call: "swap", args: [1] }, "hole"],
    ["dividing by zero", { id: "b1", do: "set", var: "x", value: { op: "/", a: 1, b: 0 } }, "math"],
    ["huge numbers", { id: "b1", do: "set", var: "x", value: { op: "*", a: 2 ** 40, b: 2 ** 40 } }, "math"],
    ["unknown operations", { id: "b1", do: "call", call: "fly" }, "world"],
    ["seats that don't exist", { id: "b1", do: "call", call: "swap", args: [1, 4] }, "world"],
  ])("explains %s and points at the block", (_, stmt, reason) => {
    const { error } = go([stmt]);
    expect(error).toMatchObject({ reason, blockId: "b1" });
    expect(error?.message).toBeTruthy();
  });

  it("keeps everything up to the mistake, so it can be replayed", () => {
    const r = go([swap(1, 2), swap(1, 9)]);
    expect(r.frames).toHaveLength(1);
    expect(r.end.seats.map((s) => s.value)).toEqual([1, 3, 2]);
  });

  it("does not hide bugs in a world", () => {
    const bad = { ...row, ops: [{ ...row.ops[0], run: () => { throw new TypeError("bug"); } }] };
    expect(() => run([swap(1, 2)], bad, { values: [1, 2] })).toThrow(TypeError);
  });
});

describe("recording", () => {
  it("gives the same frames every time and never changes old ones", () => {
    const program: Program = [swap(1, 2), swap(2, 3)];
    const a = go(program);
    expect(a).toEqual(go(program));
    expect(a.start.seats.map((s) => s.value)).toEqual([3, 1, 2]);
    expect(a.frames.map((f) => f.state.seats.map((s) => s.value))).toEqual([[1, 3, 2], [1, 2, 3]]);
  });

  it("counts looks and actions as steps, but not free questions", () => {
    const r = go([
      set({ call: "students" }),
      { do: "if", cond: { call: "bigger", args: [1, 2] }, then: [swap(1, 2)] },
    ]);
    expect(r).toMatchObject({ steps: 2, actions: 1 });
    expect(r.frames.map((f) => f.kind)).toEqual(["block", "look", "act"]);
  });
});

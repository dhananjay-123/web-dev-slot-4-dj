import { describe, expect, it } from "vitest";
import { row, type RowGoal, type RowInput } from "./row";

const op = (name: string) => row.ops.find((o) => o.name === name)!;
const check = (goal: RowGoal, from: RowInput, moves: [string, number[]][] = []) => {
  const start = row.create(from);
  return row.check(goal, start, moves.reduce((s, [name, args]) => op(name).run(s, args).state, start));
};

describe("row world", () => {
  it("covers numbers until they are looked at", () => {
    const start = row.create({ values: [5, 6, 7], hidden: true });
    expect(start.seats.map((s) => s.seen)).toEqual([false, false, false]);
    expect(op("bigger").run(start, [1, 3]).state.seats.map((s) => s.seen)).toEqual([true, false, true]);
    expect(op("number_at").run(start, [2])).toMatchObject({ value: 6, focus: [1] });
  });

  it("rejects seats outside the row, and a wanted number that isn't set", () => {
    const start = row.create({ values: [5, 6] });
    for (const n of [0, 3, -1, 1.5]) expect(() => op("pick").run(start, [n])).toThrow(/no seat/);
    expect(() => op("target").run(start, [])).toThrow();
  });

  it("checks sorted rows, with equal numbers allowed", () => {
    expect(check({ type: "sorted" }, { values: [1, 2, 2, 5] }).ok).toBe(true);
    expect(check({ type: "sorted" }, { values: [1, 5, 2] })).toMatchObject({ ok: false, focus: [1, 2] });
  });

  it("checks reversed rows by student, not by number", () => {
    expect(check({ type: "reversed" }, { values: [4, 4] }).ok).toBe(false);
    expect(check({ type: "reversed" }, { values: [4, 4] }, [["swap", [1, 2]]]).ok).toBe(true);
  });

  it("checks the last seat", () => {
    expect(check({ type: "biggest-last" }, { values: [1, 2, 9] }).ok).toBe(true);
    expect(check({ type: "biggest-last" }, { values: [9, 2, 1] })).toMatchObject({ ok: false, focus: [0] });
  });

  it("checks picks", () => {
    const biggest: RowGoal = { type: "picked", what: "biggest" };
    const target: RowGoal = { type: "picked", what: "target" };
    expect(check(biggest, { values: [1, 9] }).message).toMatch(/haven't picked/);
    expect(check(biggest, { values: [1, 9] }, [["pick", [1]]]).message).toBe("You picked 1, but 9 is bigger.");
    expect(check(biggest, { values: [1, 9] }, [["pick", [2]]]).ok).toBe(true);
    expect(check(target, { values: [1, 9], target: 1 }, [["pick", [1]]]).ok).toBe(true);
    expect(check(target, { values: [1, 9], target: 1 }, [["pick", [2]]]).message).toMatch(/1 was wanted/);
  });
});

describe("answers and pairs", () => {
  const start = row.create({ values: [5, 1, 9, 2], target: 14 });
  const after = (name: string, ...args: number[]) => row.ops.find((o) => o.name === name)!.run(start, args).state;

  it("checks a pair by its sum", () => {
    expect(row.check({ type: "pair" }, start, start).message).toContain("haven't picked");
    expect(row.check({ type: "pair" }, start, after("pick_two", 3, 1)).ok).toBe(true);
    expect(row.check({ type: "pair" }, start, after("pick_two", 1, 2)).message).toBe("5 + 1 is 6, but 14 was wanted.");
    expect(() => after("pick_two", 2, 2)).toThrow("two different");
  });

  it("checks sums and the best three neighbours", () => {
    expect(row.check({ type: "answer", what: "sum" }, start, after("answer", 17)).ok).toBe(true);
    expect(row.check({ type: "answer", what: "best-three" }, start, after("answer", 15)).ok).toBe(true);
    expect(row.check({ type: "answer", what: "sum" }, start, after("answer", 3)).message).toBe("You answered 3, but 17 is right.");
    expect(row.check({ type: "answer", what: "sum" }, start, start).ok).toBe(false);
  });
});

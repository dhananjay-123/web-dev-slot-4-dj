import { describe, expect, it } from "vitest";
import { canteen, type CanteenGoal, type CanteenInput } from "./canteen";

const op = (name: string) => canteen.ops.find((o) => o.name === name)!;
const after = (from: CanteenInput, moves: string[]) => moves.reduce((s, name) => op(name).run(s, []).state, canteen.create(from));
const check = (goal: CanteenGoal, from: CanteenInput, moves: string[]) => canteen.check(goal, canteen.create(from), after(from, moves));
const trays = (...values: number[]): CanteenInput => ({ show: "trays", values });
const people = (...values: number[]): CanteenInput => ({ show: "people", values });

describe("canteen world", () => {
  it("is a queue at the front and a stack on the pile", () => {
    const s = after(trays(1, 2, 3), ["push", "push", "to_back", "pop", "serve"]);
    expect(s.table.map((i) => i.value)).toEqual([2, 3]);
    expect(s.pile.map((i) => i.value)).toEqual([1]);
    expect(s.line).toEqual([]);
  });

  it("explains impossible moves", () => {
    for (const name of ["serve", "to_back", "push", "front", "scoop", "is_box"]) expect(() => after(trays(1), ["serve", name])).toThrow("The line is empty.");
    for (const name of ["pop", "top", "fits", "throw_pair"]) expect(() => after(trays(1), [name])).toThrow("The pile is empty.");
    expect(() => after({ show: "lids", values: "(]" }, ["push", "throw_pair"])).toThrow("] doesn't fit on (.");
    expect(() => after(people(1), ["scoop", "scoop"])).toThrow("already has everything");
  });

  it("checks orders", () => {
    const reversed: CanteenGoal = { type: "order", rule: "reversed" };
    expect(check(reversed, trays(1, 2), ["push", "push", "pop", "pop"]).ok).toBe(true);
    expect(check(reversed, trays(1, 2), ["serve"])).toMatchObject({ ok: false, message: "Place 1 on the table should be tray 2.", focus: [0] });
    expect(check(reversed, trays(1, 2), ["push", "push", "pop"])).toMatchObject({ ok: false, message: "1 is not on the table yet." });
    // Two trays with the same number can't be told apart.
    expect(check({ type: "order", rule: "sorted" }, trays(4, 4), ["push", "push", "pop", "pop"]).ok).toBe(true);
  });

  it("knows who leaves when every third goes", () => {
    const round = ["to_back", "to_back", "serve"];
    // The well-known answer for 5 people: 3, 1, 5, 2, 4.
    const s = after(people(1, 2, 3, 4, 5), Array(5).fill(round).flat());
    expect(s.table.map((i) => i.id + 1)).toEqual([3, 1, 5, 2, 4]);
    expect(check({ type: "order", rule: "every-third" }, people(1, 2, 3, 4, 5), Array(5).fill(round).flat()).ok).toBe(true);
  });

  it("knows who finishes first when students take turns", () => {
    const moves = ["scoop", "to_back", "scoop", "serve", "scoop", "serve"];
    expect(check({ type: "order", rule: "take-turns" }, people(2, 1), moves).ok).toBe(true);
    expect(check({ type: "order", rule: "take-turns" }, people(2, 1), ["scoop", "scoop", "serve"]).message).toContain("started in place 2");
  });

  it.each([["()", 1], ["([]){}", 1], ["(]", 0], ["((", 0], [")(", 0], ["([)]", 0]])("checks lids: %s is %i", (values, want) => {
    const start = canteen.create({ show: "lids", values });
    for (const answer of [0, 1]) expect(canteen.check({ type: "balanced" }, start, { ...start, answer }).ok).toBe(answer === want);
    expect(canteen.check({ type: "balanced" }, start, start).ok).toBe(false);
  });
});

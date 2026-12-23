import { describe, expect, it } from "vitest";
import { worlds } from ".";
import { campus, type CampusState } from "./campus";

const op = (name: string) => campus.ops.find((o) => o.name === name)!;
const run = (s: CampusState, name: string, ...args: number[]) => op(name).run(s, args);
const start = campus.create({ map: ["D.#", "#..", "#.D"] });

describe("campus world", () => {
  it("finds neighbours, and 0 for walls and edges", () => {
    const beside = (room: number) => [1, 2, 3, 4].map((side) => run(start, "beside", side, room).value);
    expect(beside(1)).toEqual([0, 2, 0, 0]);
    expect(beside(5)).toEqual([2, 6, 8, 0]);
    expect(beside(6)).toEqual([0, 0, 9, 5]);
    expect(() => run(start, "beside", 5, 1)).toThrow("Sides go from 1 to 4");
  });

  it("is new until it has a number, and never for walls or outside", () => {
    expect([0, 1, 3, 99].map((r) => run(start, "is_new", r).value)).toEqual([false, true, false, false]);
    expect(run(run(start, "write", 1, 0).state, "is_new", 1).value).toBe(false);
  });

  it("takes rooms in the order they joined", () => {
    const s = run(run(start, "join", 5).state, "join", 2).state;
    const first = run(s, "take");
    expect(first).toMatchObject({ value: 5, state: { at: 4, queue: [1] } });
    expect(run(first.state, "take").value).toBe(2);
  });

  it("explains impossible moves", () => {
    expect(() => run(start, "take")).toThrow("The queue is empty.");
    expect(() => run(start, "write", 3, 1)).toThrow("is a wall");
    expect(() => run(start, "join", 0)).toThrow("There is no room 0.");
    expect(() => run(start, "number_in", 1)).toThrow("no number yet");
    expect(() => run(start, "door", 3)).toThrow("This map has 2.");
    let s = start;
    expect(() => { for (;;) s = run(s, "join", 1).state; }).toThrow("already visited");
  });

  it("checks distances to the nearest door", () => {
    const with_ = (numbers: (number | null)[]) => campus.check({ type: "distances" }, start, { ...start, numbers });
    const _ = null;
    expect(with_([0, 1, _, _, 2, 1, _, 1, 0]).ok).toBe(true);
    expect(with_([0, 1, _, _, 3, 1, _, 1, 0])).toMatchObject({ ok: false, focus: [4], message: "Room 5 says 3, but the nearest door is 2 steps away." });
    expect(with_([0, 1, _, _, 2, 1, _, 1, _])).toMatchObject({ ok: false, focus: [8] });
  });

  it("doesn't accept numbers where nobody can walk", () => {
    const s = campus.create({ map: ["D#.", ".#."] });
    expect(campus.check({ type: "reached" }, s, { ...s, numbers: [1, null, null, 1, null, null] }).ok).toBe(true);
    expect(campus.check({ type: "reached" }, s, { ...s, numbers: [1, null, 1, 1, null, null] })).toMatchObject({ ok: false, focus: [2] });
  });

  it("counts islands, which don't connect at corners", () => {
    const s = campus.create({ map: [".#.", "#.#", ".#."] });
    expect(campus.check({ type: "islands" }, s, { ...s, answer: 5 }).ok).toBe(true);
    expect(campus.check({ type: "islands" }, s, { ...s, answer: 1 }).message).toContain("5 is right");
  });
});

it("blocks with the same name are the same in every world", () => {
  const seen = new Map<string, string>();
  for (const world of Object.values(worlds)) {
    for (const { name, label, kind, args, tooltip } of world.ops) {
      const shape = JSON.stringify({ label, kind, args, tooltip });
      expect(seen.get(name) ?? shape).toBe(shape);
      seen.set(name, shape);
    }
  }
});

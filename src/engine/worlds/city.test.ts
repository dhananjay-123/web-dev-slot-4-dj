import { describe, expect, it } from "vitest";
import { city, type CityState, UNKNOWN } from "./city";

const op = (name: string) => city.ops.find((o) => o.name === name)!;
const run = (s: CityState, name: string, ...args: number[]) => op(name).run(s, args);
/** 1 to 2 is 9 directly, but only 5 through 3. Nobody can get to 4. */
const start = city.create({ places: [[0, 0], [2, 0], [1, 1], [3, 3]], roads: [[1, 2, 9], [3, 1, 2], [2, 3, 3]], target: 2 });

describe("city world", () => {
  it("lists roads from both ends", () => {
    expect(run(start, "roads_at", 1).value).toBe(2);
    expect([1, 2].map((k) => run(start, "road_end", k, 1).value)).toEqual([2, 3]);
    expect(run(start, "road_length", 2, 3)).toMatchObject({ value: 3, focus: [2, 1] });
    expect(run(start, "roads_at", 4).value).toBe(0);
  });

  it("takes open places from near to far, and each only once", () => {
    let s = [[1, 7], [2, 4], [3, 5]].reduce((s, [p, d]) => run(s, "set_distance", p, d).state, start);
    const order: unknown[] = [];
    while (!run(s, "none_open").value) {
      const taken = run(s, "take_nearest");
      order.push(taken.value);
      s = taken.state;
    }
    expect(order).toEqual([2, 3, 1]);
    expect(() => run(s, "take_nearest")).toThrow("No place is open");
  });

  it("explains impossible moves", () => {
    expect(run(start, "distance", 3).value).toBe(UNKNOWN);
    expect(() => run(start, "distance", 5)).toThrow("no place 5");
    expect(() => run(start, "road_length", 3, 1)).toThrow("Place 1 has no road 3. It has 2.");
    expect(() => run(start, "walk_to", 4)).toThrow("There is no road from place 2 to place 4.");
    const quiet = city.create({ places: [[0, 0], [1, 0]], roads: [[1, 2, 1]] });
    expect(() => run(quiet, "goal_place")).toThrow();
    expect(() => run(quiet, "walk_to", 1)).toThrow("Nobody is walking");
  });

  it("checks distances", () => {
    const check = (...distances: (number | null)[]) => city.check({ type: "distances" }, start, { ...start, distances });
    expect(check(0, 5, 2, null).ok).toBe(true);
    expect(check(0, 9, 2, null)).toMatchObject({ ok: false, focus: [1], message: "Place 2 says 9, but the shortest way is 5." });
    expect(check(0, null, 2, null).message).toBe("Place 2 has no distance yet.");
    expect(check(0, 5, 2, 7).ok).toBe(false);
  });

  it("checks the last place to hear the news", () => {
    expect(city.check({ type: "latest" }, start, { ...start, answer: 5 }).ok).toBe(true);
    expect(city.check({ type: "latest" }, start, { ...start, answer: 9 }).ok).toBe(false);
    expect(city.check({ type: "latest" }, start, start).ok).toBe(false);
  });

  it("checks the way walked, not only where it ends", () => {
    const walk = (...to: number[]) => city.check({ type: "path" }, start, to.reduce((s, p) => run(s, "walk_to", p).state, start));
    expect(walk(3, 1).ok).toBe(true);
    expect(walk(1).message).toBe("Your way is 9 long, but there is one of 5.");
    expect(walk(3).message).toContain("end at place 1");
  });
});

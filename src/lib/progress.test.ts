import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Program } from "@/engine/ast";
import { getSaved, loadWork, markForgotten, markSent, parseSaved, recordRun, saveWork, setOwner } from "./progress";

const store = new Map<string, string>();
const program: Program = [{ do: "call", call: "swap", args: [1, 2] }];
const day = new Date(2026, 11, 23, 12);
const win = (slug: string, stars: number, p = program, now = day) => recordRun({ slug, passed: true, stars, blocks: 1, steps: 2 }, p, "solved", now);

beforeEach(() => {
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() { return store.size; },
  });
});
afterEach(() => {
  store.clear();
  vi.unstubAllGlobals();
});

describe("saved progress", () => {
  it("keeps the best stars and the program that earned them", () => {
    win("a", 2);
    win("a", 1, []);
    expect(getSaved()).toMatchObject({ stars: { a: 2 }, programs: { a: program }, days: { "2026-12-23": 2 } });
    expect(getSaved()).toBe(getSaved());
  });

  it("keeps the shorter of two equal wins", () => {
    const run = (steps: number, p: Program) => recordRun({ slug: "a", passed: true, stars: 3, blocks: 1, steps }, p, "solved", day);
    run(5, program);
    run(9, []);
    expect(getSaved().programs.a).toEqual(program);
    run(4, []);
    expect(getSaved().programs.a).toEqual([]);
  });

  it("remembers what the account hasn't confirmed", () => {
    win("a", 3);
    win("b", 3);
    const { programs } = getSaved();
    markSent({ a: programs.a });
    expect(getSaved().unsent).toEqual(["b"]);
    markSent({ b: [] });
    expect(getSaved().unsent).toEqual(["b"]);
  });

  it("keeps players on a shared computer apart", () => {
    const work = { blocks: { languageVersion: 0, blocks: [] } };
    win("a", 3);
    saveWork("a", work);
    setOwner("ana");
    expect(getSaved()).toMatchObject({ stars: { a: 3 }, unsent: ["a"] });
    expect(loadWork("a")).toEqual(work);
    setOwner(null);
    expect(getSaved().stars).toEqual({});
    expect(loadWork("a")).toBeNull();
    win("b", 1);
    setOwner("ben");
    expect(getSaved().stars).toEqual({ b: 1 });
    setOwner("ana");
    expect(getSaved().stars).toEqual({ a: 3 });
  });

  it("counts failed runs as practice, but not as solved", () => {
    recordRun({ slug: "a", passed: false, stars: 0, blocks: 1, steps: 2 }, program, "solved", day);
    expect(getSaved()).toMatchObject({ stars: {}, reviews: {}, days: { "2026-12-23": 1 } });
    expect(getSaved().recent).toHaveLength(1);
  });

  it("plans the first revision for tomorrow, and starts over when forgotten", () => {
    win("a", 3);
    expect(getSaved().reviews.a).toEqual({ step: 0, due: "2026-12-24" });
    const tomorrow = new Date(2026, 11, 24, 9);
    recordRun({ slug: "a", passed: true, stars: 3, blocks: 1, steps: 2 }, program, "remembered", tomorrow);
    expect(getSaved().reviews.a).toEqual({ step: 1, due: "2026-12-27" });
    markForgotten("a", tomorrow);
    expect(getSaved().reviews.a).toEqual({ step: 0, due: "2026-12-25" });
  });

  it("keeps a short history", () => {
    for (let k = 0; k < 30; k++) win(`l${k}`, 1);
    expect(getSaved().recent).toHaveLength(20);
    expect(getSaved().recent[0].slug).toBe("l29");
  });

  it.each(["", "not json", "[]", "null", "7", '{"stars":{"a":99,"b":"x"},"days":{"soon":1},"reviews":{"a":1},"recent":[1,{}],"programs":{"a":1}}'])(
    "ignores damaged data: %s",
    (raw) => expect(parseSaved(raw)).toEqual({ stars: {}, days: {}, reviews: {}, recent: [], programs: {}, marks: {}, unsent: [] }),
  );

  it("saves and clears work", () => {
    const work = { blocks: { languageVersion: 0, blocks: [] } };
    saveWork("a", work);
    expect(loadWork("a")).toEqual(work);
    saveWork("a", null);
    expect(loadWork("a")).toBeNull();
  });

  it("keeps working when storage is blocked", () => {
    const blocked = () => { throw new Error("blocked"); };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
    expect(() => win("a", 3)).not.toThrow();
    expect(loadWork("a")).toBeNull();
  });
});

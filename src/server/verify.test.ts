import { describe, expect, it } from "vitest";
import { loadPacks } from "@/levels/load";
import { tooDeep, verify } from "./verify";

const swap = { do: "call", call: "swap", args: [1, 2] };

describe("checking a solution on the server", () => {
  it("accepts every level's own solution, with full stars", () => {
    for (const { slug, file } of loadPacks().flatMap((p) => p.levels)) expect(verify(slug, file.solution)).toMatchObject({ slug, stars: 3 });
  });

  it("works out stars and points itself", () => {
    expect(verify("trading-places", [swap, swap, swap])).toEqual({ slug: "trading-places", stars: 1, points: 10, blocks: 3, steps: 6 });
  });

  it.each<[string, string, unknown]>([
    ["a wrong answer", "only-if-needed", [swap]],
    ["a level that doesn't exist", "nope", [swap]],
    ["a level name with tricks in it", "../../package", [swap]],
    ["no program", "trading-places", []],
    ["something else", "trading-places", "swap"],
    ["extra fields", "trading-places", [{ ...swap, points: 999 }]],
    ["an endless loop", "trading-places", [swap, { do: "while", cond: { op: "==", a: 1, b: 1 }, body: [] }]],
    ["a huge program", "trading-places", Array(500).fill(swap)],
  ])("rejects %s", (_, slug, program) => expect(verify(slug, program)).toBeNull());

  it("spots nesting made to exhaust the server", () => {
    expect(tooDeep("[".repeat(5000))).toBe(true);
    expect(tooDeep(JSON.stringify([swap]))).toBe(false);
  });
});

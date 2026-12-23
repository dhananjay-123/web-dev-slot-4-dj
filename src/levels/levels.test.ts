import { describe, expect, it } from "vitest";
import { toProgram, toWorkspace } from "@/blocks/convert";
import type { Expr, Program } from "@/engine/ast";
import { judge, stars } from "@/engine/judge";
import { worlds } from "@/engine/worlds";
import { getLevel, getPacks, loadPacks } from "./load";

/**
 * Every level file is checked here, so a level that can't be won, or that is
 * already won before you start, never reaches players.
 */
const levels = loadPacks().flatMap((p) => p.levels);

/** Names of the toolbox blocks a program needs. */
function needs(program: Program) {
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
      if (value.not) blocks.add("not");
      if (value.op) blocks.add(["and", "or"].includes(value.op) ? "logic" : "+-*/".includes(value.op) ? "math" : "compare");
    }
    return value;
  });
  return { blocks, ops, vars };
}

/** Removes the ids the block editor adds. */
const plain = (p: Program | Expr) => JSON.parse(JSON.stringify(p, (k, v) => (k === "id" ? undefined : v)));

describe.each(levels.map((l) => [l.slug, l.file] as const))("level %s", (_, level) => {
  const world = worlds[level.world];
  const play = (program: Program) => judge(program, world, level.goal, level.tests);

  it("is solved by its solution, with three stars", () => {
    const result = play(level.solution);
    expect(result.verdicts.map((v) => v.message)).toEqual(level.tests.map(() => undefined));
    expect({ ...level.stars, got: stars(result, level.stars), blocksUsed: result.blocks, stepsUsed: result.steps }).toMatchObject({ got: 3 });
  });

  it("is not already solved by its starter blocks", () => {
    expect(play(level.starter).passed).toBe(false);
  });

  it("offers every block its solution and starter need", () => {
    for (const program of [level.solution, level.starter]) {
      const used = needs(program);
      expect(level.blocks).toEqual(expect.arrayContaining([...used.blocks]));
      expect(level.ops).toEqual(expect.arrayContaining([...used.ops]));
      expect(level.vars).toEqual(expect.arrayContaining([...used.vars]));
    }
  });

  it("only offers operations that exist", () => {
    expect(world.ops.map((o) => o.name)).toEqual(expect.arrayContaining(level.ops));
  });

  it("survives a trip through the block editor", () => {
    for (const program of [level.solution, level.starter]) {
      expect(plain(toProgram(toWorkspace(program)))).toEqual(plain(program));
    }
  });
});

describe("loading", () => {
  it("numbers levels in order and links each to the next", () => {
    const summaries = getPacks().flatMap((p) => p.levels);
    expect(summaries.map((l) => l.number)).toEqual(summaries.map((_, i) => i + 1));
    expect(getLevel(summaries[0].slug)?.next).toBe(summaries[1].slug);
    expect(getLevel(summaries.at(-1)!.slug)?.next).toBeNull();
    expect(getLevel("nope")).toBeNull();
  });

  it("never sends the answer to players", () => {
    for (const l of levels) expect(getLevel(l.slug)).not.toHaveProperty("solution");
  });
});

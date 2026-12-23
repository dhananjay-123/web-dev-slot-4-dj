import { countBlocks, type Program } from "@/engine/ast";
import { judge, stars } from "@/engine/judge";
import { worlds } from "@/engine/worlds";
import { loadPacks } from "@/levels/load";
import { needs } from "@/levels/needs";
import { programSchema } from "@/levels/schema";
import { pointsFor } from "@/lib/stats";

/** Largest request we read, in characters. */
export const MAX_BODY = 60_000;
const MAX_DEPTH = 80;
const MAX_BLOCKS = 60;

export interface Verified {
  slug: string;
  stars: number;
  points: number;
  blocks: number;
  steps: number;
}

/** Checking nested data uses recursion, so refuse absurd depths before parsing. */
export function tooDeep(json: string): boolean {
  let depth = 0;
  for (const c of json) {
    if (c === "{" || c === "[") depth += 1;
    else if (c === "}" || c === "]") depth -= 1;
    if (depth > MAX_DEPTH) return true;
  }
  return false;
}

/** Only what the level's toolbox offers. Otherwise a crafted program could beat honest ones, or be made to run slowly. */
function allowed(program: Program, level: { blocks: readonly string[]; ops: readonly string[]; vars: readonly string[] }): boolean {
  if (countBlocks(program) > MAX_BLOCKS) return false;
  const used = needs(program);
  return [...used.blocks].every((b) => level.blocks.includes(b)) && [...used.ops].every((o) => level.ops.includes(o)) && [...used.vars].every((v) => level.vars.includes(v));
}

/** Runs a player's program again. A score never comes from the browser. */
export function verify(slug: string, program: unknown): Verified | null {
  const level = loadPacks().flatMap((p) => p.levels).find((l) => l.slug === slug)?.file;
  if (!level) return null;
  const parsed = programSchema.safeParse(program);
  if (!parsed.success || !allowed(parsed.data, level)) return null;
  const result = judge(parsed.data, worlds[level.world], level.goal, level.tests);
  if (!result.passed) return null;
  const earned = stars(result, level.stars);
  return { slug, stars: earned, points: pointsFor(level.difficulty, earned), blocks: result.blocks, steps: result.steps };
}

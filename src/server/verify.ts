import { judge, stars } from "@/engine/judge";
import { worlds } from "@/engine/worlds";
import { loadPacks } from "@/levels/load";
import { programSchema } from "@/levels/schema";
import { pointsFor } from "@/lib/stats";

/** Largest request we read, in characters. */
export const MAX_BODY = 60_000;
const MAX_DEPTH = 80;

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

/** Runs a player's program again. A score never comes from the browser. */
export function verify(slug: string, program: unknown): Verified | null {
  const level = loadPacks().flatMap((p) => p.levels).find((l) => l.slug === slug)?.file;
  if (!level) return null;
  const parsed = programSchema.safeParse(program);
  if (!parsed.success) return null;
  const result = judge(parsed.data, worlds[level.world], level.goal, level.tests);
  if (!result.passed) return null;
  const earned = stars(result, level.stars);
  return { slug, stars: earned, points: pointsFor(level.difficulty, earned), blocks: result.blocks, steps: result.steps };
}

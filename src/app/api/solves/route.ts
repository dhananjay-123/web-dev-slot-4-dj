import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { accountsOpen } from "@/lib/platform";
import { currentUser, serverDb, userDb } from "@/server/db";
import { MAX_BODY, tooDeep, verify } from "@/server/verify";

const bodySchema = z.strictObject({
  solutions: z.array(z.strictObject({ slug: z.string().max(60), program: z.unknown() })).min(1).max(10),
});

const problem = (status: number, text: string) => NextResponse.json({ problem: text }, { status });

/** Stops reading as soon as it is too long. */
async function readText(request: NextRequest, max: number): Promise<string | null> {
  const reader = request.body?.pipeThrough(new TextDecoderStream()).getReader();
  let text = "";
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    text += value;
    if (text.length > max) {
      await reader.cancel();
      return null;
    }
  }
  return text;
}

/** Takes winning programs, runs them again and saves the results. */
export async function POST(request: NextRequest) {
  if (!accountsOpen) return problem(404, "Accounts aren't open.");
  const user = await currentUser(await userDb());
  if (!user) return problem(401, "Sign in first.");

  const text = await readText(request, MAX_BODY);
  if (text === null || tooDeep(text)) return problem(413, "That program is too big.");
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return problem(400, "That isn't JSON.");
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return problem(400, "That isn't a list of solutions.");

  const db = serverDb();
  const { solutions } = parsed.data;
  const counted = await db.rpc("count_runs", { p_user: user, p_runs: solutions.length });
  if (counted.error) return problem(503, "Saving failed. Try again later.");
  if (counted.data === false) return problem(429, "That's a lot for one day. Come back tomorrow.");
  const saved: Record<string, number> = {};
  for (const { slug, program } of solutions) {
    const result = verify(slug, program);
    if (!result) continue;
    const { error } = await db.rpc("record_solve", {
      p_user: user, p_level: slug, p_stars: result.stars, p_points: result.points, p_blocks: result.blocks, p_steps: result.steps,
    });
    if (error) return problem(503, "Saving failed. Try again later.");
    saved[slug] = result.stars;
  }
  return NextResponse.json({ saved });
}

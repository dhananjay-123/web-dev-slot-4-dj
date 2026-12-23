import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { accountsOpen } from "@/lib/platform";
import { currentUser, serverDb, userDb } from "@/server/db";
import { MAX_BODY, tooDeep, verify } from "@/server/verify";

const bodySchema = z.strictObject({
  solutions: z.array(z.strictObject({ slug: z.string().max(60), program: z.unknown() })).min(1).max(10),
});

const problem = (status: number, text: string) => NextResponse.json({ problem: text }, { status });

/** Takes winning programs, runs them again and saves the results. */
export async function POST(request: NextRequest) {
  if (!accountsOpen) return problem(404, "Accounts aren't open.");
  const user = await currentUser(await userDb());
  if (!user) return problem(401, "Sign in first.");

  const text = await request.text();
  if (text.length > MAX_BODY || tooDeep(text)) return problem(413, "That program is too big.");
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return problem(400, "That isn't JSON.");
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return problem(400, "That isn't a list of solutions.");

  const db = serverDb();
  const saved: Record<string, number> = {};
  for (const { slug, program } of parsed.data.solutions) {
    const result = verify(slug, program);
    if (!result) continue;
    const { data, error } = await db.rpc("record_solve", {
      p_user: user, p_level: slug, p_stars: result.stars, p_points: result.points, p_blocks: result.blocks, p_steps: result.steps,
    });
    if (error) return problem(503, "Saving failed. Try again later.");
    if (data === false) return problem(429, "That's a lot for one day. Come back tomorrow.");
    saved[slug] = result.stars;
  }
  return NextResponse.json({ saved });
}

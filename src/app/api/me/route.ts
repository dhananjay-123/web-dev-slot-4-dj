import { NextResponse } from "next/server";
import { accountsOpen, type Me } from "@/lib/platform";
import { currentUser, userDb } from "@/server/db";

const answer = (me: Me | null) => NextResponse.json(me, { headers: { "Cache-Control": "private, no-store" } });

export async function GET() {
  if (!accountsOpen) return answer(null);
  const db = await userDb();
  const id = await currentUser(db);
  if (!id) return answer(null);
  const [profile, admin, solves, activity] = await Promise.all([
    db.from("profiles").select("username, hero").eq("id", id).maybeSingle(),
    db.rpc("is_admin"),
    db.from("solves").select("level_slug, stars").eq("user_id", id),
    db.from("activity").select("day, runs").eq("user_id", id).order("day", { ascending: false }).limit(400),
  ]);
  if (profile.error || solves.error || activity.error) return NextResponse.json({ problem: "unavailable" }, { status: 503 });
  if (!profile.data) return answer(null);
  const { username, hero } = profile.data as { username: string; hero: number };
  const ranked = await db.from("leaderboard").select("place").eq("username", username).maybeSingle();
  return answer({
    id,
    username,
    hero,
    admin: admin.data === true,
    place: ranked.data?.place ?? null,
    stars: Object.fromEntries((solves.data as { level_slug: string; stars: number }[]).map((s) => [s.level_slug, s.stars])),
    days: Object.fromEntries((activity.data as { day: string; runs: number }[]).map((a) => [a.day, a.runs])),
  });
}

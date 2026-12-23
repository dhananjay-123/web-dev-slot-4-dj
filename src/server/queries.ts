import "server-only";
import { accountsOpen, type Announcement, type GameEvent, type LevelRanked, type News, type Ranked } from "@/lib/platform";
import { publicDb } from "./db";

/**
 * Reads for public pages, which are cached for a minute. `null` means there is
 * nothing to show yet because accounts aren't set up.
 */
const TOP = 100;

interface Answer {
  data: unknown;
  error: { message: string } | null;
}

/** An error keeps the last good copy of a cached page. While building there is none, so carry on. */
async function read<T>(query: PromiseLike<Answer>): Promise<T | null> {
  const { data, error } = await query;
  if (!error) return data as T;
  if (process.env.NEXT_PHASE === "phase-production-build") return null;
  throw new Error(`Reading from the database failed: ${error.message}`);
}

const RANKED = "place, username, hero, points, stars, solved";

export async function getLeaderboard(): Promise<Ranked[] | null> {
  return accountsOpen ? read(publicDb().from("leaderboard").select(RANKED).order("place").limit(TOP)) : null;
}

export async function getEventLeaderboard(id: number): Promise<Ranked[] | null> {
  return accountsOpen ? read(publicDb().from("event_leaderboard").select(RANKED).eq("event_id", id).order("place").limit(TOP)) : null;
}

export async function getLevelLeaderboard(slug: string): Promise<LevelRanked[] | null> {
  return accountsOpen
    ? read(publicDb().from("level_leaderboard").select("place, username, hero, stars, steps, blocks").eq("level_slug", slug).order("place").limit(TOP))
    : null;
}

export async function getNews(): Promise<News | null> {
  if (!accountsOpen) return null;
  const db = publicDb();
  const [announcements, events] = await Promise.all([
    read<Announcement[]>(db.from("announcements").select("*").order("pinned", { ascending: false }).order("publish_at", { ascending: false }).limit(30)),
    read<GameEvent[]>(db.from("events").select("*").order("starts_at", { ascending: false }).limit(30)),
  ]);
  return { announcements: announcements ?? [], events: events ?? [] };
}

export async function getEvent(slug: string): Promise<GameEvent | null> {
  return accountsOpen ? read(publicDb().from("events").select("*").eq("slug", slug).maybeSingle()) : null;
}

export interface PublicPlayer {
  username: string;
  hero: number;
  created_at: string;
  place: number | null;
  solves: { slug: string; stars: number }[];
  days: Record<string, number>;
}

export async function getPlayer(username: string): Promise<PublicPlayer | null> {
  if (!accountsOpen) return null;
  const db = publicDb();
  const profile = await read<{ id: string; username: string; hero: number; created_at: string }>(
    db.from("profiles").select("id, username, hero, created_at").eq("username", username).maybeSingle(),
  );
  if (!profile) return null;
  const [solves, activity, ranked] = await Promise.all([
    read<{ level_slug: string; stars: number }[]>(db.from("solves").select("level_slug, stars").eq("user_id", profile.id)),
    read<{ day: string; runs: number }[]>(db.from("activity").select("day, runs").eq("user_id", profile.id).order("day", { ascending: false }).limit(400)),
    read<{ place: number }>(db.from("leaderboard").select("place").eq("username", username).maybeSingle()),
  ]);
  return {
    username: profile.username,
    hero: profile.hero,
    created_at: profile.created_at,
    place: ranked?.place ?? null,
    solves: (solves ?? []).map((s) => ({ slug: s.level_slug, stars: s.stars })),
    days: Object.fromEntries((activity ?? []).map((a) => [a.day, a.runs])),
  };
}

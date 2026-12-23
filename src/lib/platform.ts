/** Shapes shared by the server and the pages. */
export const accountsOpen = process.env.ACCOUNTS_OPEN === "yes";

export interface Ranked {
  place: number;
  username: string;
  hero: number;
  points: number;
  stars: number;
  solved: number;
}

export interface LevelRanked {
  place: number;
  username: string;
  hero: number;
  stars: number;
  steps: number;
  blocks: number;
}

export interface Announcement {
  id: number;
  title: string;
  body: string;
  link: string | null;
  pinned: boolean;
  publish_at: string;
  pushed_at: string | null;
}

export interface GameEvent {
  id: number;
  slug: string;
  title: string;
  blurb: string;
  level_slugs: string[];
  starts_at: string;
  ends_at: string;
  published: boolean;
}

export interface News {
  announcements: Announcement[];
  events: GameEvent[];
}

/** The signed-in player. */
export interface Me {
  id: string;
  username: string;
  hero: number;
  admin: boolean;
  place: number | null;
  /** Stars the server has confirmed, for each level. */
  stars: Record<string, number>;
  days: Record<string, number>;
}

export const USERNAME = /^[a-z0-9][a-z0-9-]{1,18}[a-z0-9]$/;
export const HEROES = 9;

export type EventPhase = "soon" | "live" | "over";

export function eventPhase(event: Pick<GameEvent, "starts_at" | "ends_at">, now: number): EventPhase {
  if (now < Date.parse(event.starts_at)) return "soon";
  return now <= Date.parse(event.ends_at) ? "live" : "over";
}

/** "2 days", "3 hours" or "5 minutes". */
export function roughly(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  const [n, unit] = minutes >= 2880 ? [Math.round(minutes / 1440), "day"] : minutes >= 120 ? [Math.round(minutes / 60), "hour"] : [minutes, "minute"];
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}

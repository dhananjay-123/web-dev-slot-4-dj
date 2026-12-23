import type { Difficulty, LevelSummary } from "@/levels/types";

/** Everything the profile and the rankings are worked out from. All pure. */
export interface Solve {
  slug: string;
  stars: number;
}

/** Runs for each day, keyed by date (2026-12-23). */
export type Days = Readonly<Record<string, number>>;

const WORTH: Record<Difficulty, number> = { easy: 10, medium: 20, hard: 30 };

export const pointsFor = (difficulty: Difficulty, stars: number) => WORTH[difficulty] * stars;

/** The date on the player's own calendar. */
export function dayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Counts in calendar days, so it is right even when clocks change. */
export function addDays(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** "24 Dec", from a date like 2026-12-24. */
export function shortDate(key: string): string {
  return new Date(`${key}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
}

/** Days in a row. Today only counts once you've played, but doesn't break the streak before that. */
export function streak(days: Days, today: string): { now: number; best: number } {
  let now = 0;
  for (let d = days[today] ? today : addDays(today, -1); days[d]; d = addDays(d, -1)) now += 1;
  let best = 0;
  let run = 0;
  let previous = "";
  for (const d of Object.keys(days).filter((k) => days[k] > 0).sort()) {
    run = addDays(previous || d, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    previous = d;
  }
  return { now, best };
}

export interface CalendarDay {
  date: string;
  count: number;
  /** 0 to 4, for the color. */
  level: number;
}

/** Whole weeks, Monday first. The last one ends today. */
export function calendar(days: Days, today: string, weeks: number): CalendarDay[][] {
  const [y, m, d] = today.split("-").map(Number);
  const weekday = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  const first = addDays(today, -weekday - (weeks - 1) * 7);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, i) => addDays(first, w * 7 + i))
      .filter((date) => date <= today)
      .map((date) => {
        const count = days[date] ?? 0;
        return { date, count, level: count === 0 ? 0 : count < 3 ? 1 : count < 6 ? 2 : count < 12 ? 3 : 4 };
      }),
  );
}

const TITLES: [number, string][] = [[0, "Newcomer"], [30, "Block Stacker"], [120, "Row Runner"], [240, "Sorter"], [400, "Pathfinder"], [800, "Algorithm Master"]];

export function title(points: number): { name: string; next?: { name: string; at: number } } {
  const i = TITLES.findLastIndex(([at]) => points >= at);
  const next = TITLES[i + 1];
  return { name: TITLES[i][1], next: next && { name: next[1], at: next[0] } };
}

export interface Summary {
  points: number;
  stars: number;
  solved: number;
  byDifficulty: Record<Difficulty, { solved: number; total: number }>;
}

export function summarize(solves: readonly Solve[], levels: readonly LevelSummary[]): Summary {
  const stars = new Map(solves.map((s) => [s.slug, s.stars]));
  const out: Summary = {
    points: 0, stars: 0, solved: 0,
    byDifficulty: { easy: { solved: 0, total: 0 }, medium: { solved: 0, total: 0 }, hard: { solved: 0, total: 0 } },
  };
  for (const level of levels) {
    const group = out.byDifficulty[level.difficulty];
    group.total += 1;
    const got = stars.get(level.slug);
    if (!got) continue;
    group.solved += 1;
    out.solved += 1;
    out.stars += got;
    out.points += pointsFor(level.difficulty, got);
  }
  return out;
}

export interface Badge {
  name: string;
  how: string;
  earned: boolean;
}

export function badges(s: Summary, best: number, levels: readonly LevelSummary[], solves: readonly Solve[]): Badge[] {
  const has = (slug: string) => solves.some((x) => x.slug === slug);
  return [
    { name: "First block", how: "Solve a level", earned: s.solved > 0 },
    { name: "Three stars", how: "Get all stars on a level", earned: solves.some((x) => x.stars === 3) },
    { name: "Bubble trouble", how: "Solve Seat sort", earned: has("seat-sort") },
    { name: "Tray tower", how: "Solve Matching lids", earned: has("matching-lids") },
    { name: "Explorer", how: "Solve How far?", earned: has("how-far") },
    { name: "Navigator", how: "Solve Shortest roads", earned: has("shortest-roads") },
    { name: "Hard hat", how: "Solve a hard level", earned: s.byDifficulty.hard.solved > 0 },
    { name: "Three in a row", how: "Play 3 days in a row", earned: best >= 3 },
    { name: "Week streak", how: "Play 7 days in a row", earned: best >= 7 },
    { name: "Campus hero", how: "Solve every level", earned: levels.length > 0 && s.solved === levels.length },
    { name: "Perfect class", how: "Get every star", earned: levels.length > 0 && s.stars === levels.length * 3 },
  ];
}

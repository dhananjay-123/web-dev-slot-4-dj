import type { WorkspaceJson } from "@/blocks/convert";
import type { Program } from "@/engine/ast";
import { type Outcome, type Reviews, schedule } from "./review";
import { dayKey, type Days } from "./stats";

/**
 * Everything saved in this browser. The game works fully without an account:
 * signing in only sends winning programs to the server as well.
 */
export interface RunRecord {
  slug: string;
  /** Milliseconds since 1970. */
  at: number;
  passed: boolean;
  stars: number;
  blocks: number;
  steps: number;
}

export interface Saved {
  stars: Readonly<Record<string, number>>;
  days: Days;
  reviews: Reviews;
  /** Newest first. */
  recent: readonly RunRecord[];
  /** Best winning program of each level, for sending to an account later. */
  programs: Readonly<Record<string, Program>>;
}

const KEY = "algoblocks:v1:player";
const RECENT = 20;
const workKey = (slug: string) => `algoblocks:v1:work:${slug}`;

const EMPTY: Saved = { stars: {}, days: {}, reviews: {}, recent: [], programs: {} };
let cached: { raw: string | null; value: Saved } = { raw: null, value: EMPTY };
const listeners = new Set<() => void>();

/** Storage can be blocked or full. The game must still work without it. */
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Nothing useful to do: progress just isn't kept.
  }
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const isCount = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0;
const isDay = (x: unknown): x is string => typeof x === "string" && /^\d{4}-\d\d-\d\d$/.test(x);

function keep<T>(data: unknown, good: (value: unknown, key: string) => boolean): Record<string, T> {
  return isRecord(data) ? (Object.fromEntries(Object.entries(data).filter(([k, v]) => good(v, k))) as Record<string, T>) : {};
}

/** Never trust stored data: it may be old, edited or cut off. Keep what makes sense. */
export function parseSaved(raw: string | null): Saved {
  let data: unknown;
  try {
    data = JSON.parse(raw ?? "null");
  } catch {
    return EMPTY;
  }
  if (!isRecord(data)) return EMPTY;
  return {
    stars: keep(data.stars, (v) => isCount(v) && v >= 1 && v <= 3),
    days: keep(data.days, (v, k) => isDay(k) && isCount(v)),
    reviews: keep(data.reviews, (v) => isRecord(v) && isCount(v.step) && isDay(v.due)),
    recent: Array.isArray(data.recent)
      ? data.recent.filter((r): r is RunRecord => isRecord(r) && typeof r.slug === "string" && [r.at, r.stars, r.blocks, r.steps].every(isCount)).slice(0, RECENT)
      : [],
    programs: keep(data.programs, Array.isArray),
  };
}

export function getSaved(): Saved {
  const raw = read(KEY);
  if (raw !== cached.raw) cached = { raw, value: parseSaved(raw) };
  return cached.value;
}

export const getServerSaved = () => EMPTY;

export function subscribeSaved(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function update(change: Partial<Saved>) {
  write(KEY, JSON.stringify({ ...getSaved(), ...change }));
  listeners.forEach((l) => l());
}

export function recordRun(run: Omit<RunRecord, "at">, program: Program, outcome: Outcome, now = new Date()) {
  const old = getSaved();
  const today = dayKey(now);
  const best = run.passed && run.stars >= (old.stars[run.slug] ?? 0);
  update({
    days: { ...old.days, [today]: (old.days[today] ?? 0) + 1 },
    recent: [{ ...run, at: now.getTime() }, ...old.recent].slice(0, RECENT),
    ...(best && { stars: { ...old.stars, [run.slug]: run.stars }, programs: { ...old.programs, [run.slug]: program } }),
    ...(run.passed && { reviews: { ...old.reviews, [run.slug]: schedule(old.reviews[run.slug], outcome, today) } }),
  });
}

/** The player gave up on remembering a level. */
export function markForgotten(slug: string, now = new Date()) {
  const { reviews } = getSaved();
  update({ reviews: { ...reviews, [slug]: schedule(reviews[slug], "forgot", dayKey(now)) } });
}

export function loadWork(slug: string): WorkspaceJson | null {
  try {
    const data: unknown = JSON.parse(read(workKey(slug)) ?? "null");
    return isRecord(data) ? (data as WorkspaceJson) : null;
  } catch {
    return null;
  }
}

export function saveWork(slug: string, work: WorkspaceJson | null) {
  write(workKey(slug), work && JSON.stringify(work));
}

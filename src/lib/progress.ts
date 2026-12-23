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
  /** Best winning program of each level. */
  programs: Readonly<Record<string, Program>>;
  /** What that program scored: its steps and blocks. */
  marks: Readonly<Record<string, readonly [steps: number, blocks: number]>>;
  /** Levels with a win the account hasn't confirmed yet. */
  unsent: readonly string[];
}

const RECENT = 20;
const OWNER = "algoblocks:v1:owner";

// Players who share a computer each keep their own progress. Guests have no owner.
const owner = () => read(OWNER) ?? "";
const playerKey = (who: string) => `algoblocks:v1:player${who && `:${who}`}`;
const workKey = (slug: string, who = owner()) => `algoblocks:v1:work:${who}:${slug}`;

const EMPTY: Saved = { stars: {}, days: {}, reviews: {}, recent: [], programs: {}, marks: {}, unsent: [] };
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
    marks: keep(data.marks, (v) => Array.isArray(v) && v.length === 2 && v.every(isCount)),
    unsent: Array.isArray(data.unsent) ? data.unsent.filter((x) => typeof x === "string") : [],
  };
}

export function getSaved(): Saved {
  const raw = read(playerKey(owner()));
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
  write(playerKey(owner()), JSON.stringify({ ...getSaved(), ...change }));
  listeners.forEach((l) => l());
}

/** Is result `a` better than `b`? The same order as in the level rankings. */
const better = (a: { stars: number; mark?: readonly number[] }, b: { stars: number; mark?: readonly number[] }) =>
  a.stars !== b.stars ? a.stars > b.stars : !b.mark || (a.mark !== undefined && (a.mark[0] !== b.mark[0] ? a.mark[0] < b.mark[0] : a.mark[1] < b.mark[1]));

/** Adds what a guest did to an account's progress. */
export function merge(account: Saved, guest: Saved): Saved {
  const out = {
    stars: { ...account.stars }, programs: { ...account.programs }, marks: { ...account.marks },
    days: { ...account.days }, reviews: { ...account.reviews },
    recent: [...guest.recent, ...account.recent].sort((a, b) => b.at - a.at).slice(0, RECENT),
    unsent: [...new Set([...account.unsent, ...guest.unsent])],
  };
  for (const [slug, stars] of Object.entries(guest.stars)) {
    if (!better({ stars, mark: guest.marks[slug] }, { stars: account.stars[slug] ?? 0, mark: account.marks[slug] })) continue;
    out.stars[slug] = stars;
    if (guest.programs[slug]) out.programs[slug] = guest.programs[slug];
    if (guest.marks[slug]) out.marks[slug] = guest.marks[slug];
  }
  for (const [day, runs] of Object.entries(guest.days)) out.days[day] = (out.days[day] ?? 0) + runs;
  for (const [slug, review] of Object.entries(guest.reviews)) if (!(out.reviews[slug]?.step >= review.step)) out.reviews[slug] = review;
  return out;
}

/** Switches to an account's progress, or to a guest's with `null`. Signing in takes the guest's progress along. */
export function setOwner(id: string | null) {
  const who = id ?? "";
  if (who === owner()) return;
  const guest = owner() === "" ? getSaved() : EMPTY;
  write(OWNER, id);
  if (id && guest !== EMPTY) {
    update(merge(getSaved(), guest));
    write(playerKey(""), null);
    for (const slug of workOf("")) {
      if (!read(workKey(slug))) write(workKey(slug), read(workKey(slug, "")));
      write(workKey(slug, ""), null);
    }
  }
  listeners.forEach((l) => l());
}

/** Levels this player has blocks saved for. */
function workOf(who: string): string[] {
  const start = workKey("", who);
  try {
    return Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? "").filter((k) => k.startsWith(start)).map((k) => k.slice(start.length));
  } catch {
    return [];
  }
}

/** The account has these. A better program found meanwhile stays on the list. */
export function markSent(sent: Readonly<Record<string, Program>>) {
  const { unsent, programs } = getSaved();
  update({ unsent: unsent.filter((slug) => !sent[slug] || programs[slug] !== sent[slug]) });
}

export function recordRun(run: Omit<RunRecord, "at">, program: Program, outcome: Outcome, now = new Date()) {
  const old = getSaved();
  const today = dayKey(now);
  const mark = [run.steps, run.blocks] as const;
  const best = run.passed && better({ stars: run.stars, mark }, { stars: old.stars[run.slug] ?? 0, mark: old.marks[run.slug] });
  update({
    days: { ...old.days, [today]: (old.days[today] ?? 0) + 1 },
    recent: [{ ...run, at: now.getTime() }, ...old.recent].slice(0, RECENT),
    ...(best && { stars: { ...old.stars, [run.slug]: run.stars }, programs: { ...old.programs, [run.slug]: program }, marks: { ...old.marks, [run.slug]: mark } }),
    // Even a win that was no better counts: an event may be on.
    ...(run.passed && { unsent: [...new Set([...old.unsent, run.slug])], reviews: { ...old.reviews, [run.slug]: schedule(old.reviews[run.slug], outcome, today) } }),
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

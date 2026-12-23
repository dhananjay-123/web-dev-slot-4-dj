import type { WorkspaceJson } from "@/blocks/convert";

/**
 * Progress saved in this browser. All reads and writes go through here, so an
 * online version only has to replace this file.
 */
const STARS_KEY = "algoblocks:v1:stars";
const workKey = (slug: string) => `algoblocks:v1:work:${slug}`;

export type Stars = Readonly<Record<string, number>>;

const EMPTY: Stars = {};
let cached: { raw: string | null; value: Stars } = { raw: null, value: EMPTY };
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

/** Never trust stored data: it may be old, edited or cut off. */
export function parseStars(raw: string | null): Stars {
  try {
    const data: unknown = JSON.parse(raw ?? "{}");
    if (!data || typeof data !== "object" || Array.isArray(data)) return EMPTY;
    return Object.fromEntries(
      Object.entries(data).filter((e): e is [string, number] => Number.isInteger(e[1]) && e[1] >= 1 && e[1] <= 3),
    );
  } catch {
    return EMPTY;
  }
}

export function getStars(): Stars {
  const raw = read(STARS_KEY);
  if (raw !== cached.raw) cached = { raw, value: parseStars(raw) };
  return cached.value;
}

export const getServerStars = () => EMPTY;

export function subscribeStars(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Keeps the best result for each level. */
export function saveStars(slug: string, count: number) {
  const now = getStars();
  if ((now[slug] ?? 0) >= count) return;
  write(STARS_KEY, JSON.stringify({ ...now, [slug]: count }));
  listeners.forEach((l) => l());
}

export function loadWork(slug: string): WorkspaceJson | null {
  try {
    const data: unknown = JSON.parse(read(workKey(slug)) ?? "null");
    return data && typeof data === "object" ? (data as WorkspaceJson) : null;
  } catch {
    return null;
  }
}

export function saveWork(slug: string, work: WorkspaceJson | null) {
  write(workKey(slug), work && JSON.stringify(work));
}

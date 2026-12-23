import { addDays } from "./stats";

/**
 * Spaced repetition. A solved level comes back after a day, then after longer
 * and longer breaks, just before it would be forgotten.
 */
export const BREAKS = [1, 3, 7, 16, 35, 90];

export interface Review {
  /** How many times it was remembered. */
  step: number;
  /** Day it should be repeated. */
  due: string;
}

export type Reviews = Readonly<Record<string, Review>>;

export type Outcome = "solved" | "remembered" | "forgot";

export function schedule(old: Review | undefined, outcome: Outcome, today: string): Review {
  if (outcome === "forgot") return { step: 0, due: addDays(today, BREAKS[0]) };
  if (!old) return { step: 0, due: addDays(today, BREAKS[0]) };
  // Repeating it early, or just playing again, proves nothing about memory.
  if (outcome === "solved" || old.due > today) return old;
  const step = Math.min(old.step + 1, BREAKS.length - 1);
  return { step, due: addDays(today, BREAKS[step]) };
}

export const isDue = (r: Review | undefined, today: string) => r !== undefined && r.due <= today;

/** 0 to 4: how firmly it sits. It drops by one while a revision is overdue. */
export function strength(r: Review | undefined, today: string): number {
  if (!r) return 0;
  return Math.max(1, Math.min(4, r.step + 1) - (isDue(r, today) ? 1 : 0));
}

export const STRENGTHS = ["Not learned", "Fresh", "Getting there", "Solid", "Locked in"];

import type { LevelFile } from "./schema";

/** A level as the player's browser gets it: everything but the answer. */
export type Level = Omit<LevelFile, "solution"> & {
  slug: string;
  number: number;
  next: string | null;
};

export interface LevelSummary {
  slug: string;
  number: number;
  title: string;
  concept: string;
}

export interface Pack {
  id: string;
  title: string;
  blurb: string;
  levels: LevelSummary[];
}

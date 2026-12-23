import type { LevelFile } from "./schema";

export type Difficulty = LevelFile["difficulty"];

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
  difficulty: Difficulty;
}

export interface Pack {
  id: string;
  title: string;
  blurb: string;
  levels: LevelSummary[];
}

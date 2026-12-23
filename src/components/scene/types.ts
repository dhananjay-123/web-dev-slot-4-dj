import type { Moment } from "@/lib/player";

export type Mood = "idle" | "win" | "fail";

export interface SceneFrame<S> {
  /** Canvas size in art pixels. One art pixel covers several screen pixels. */
  width: number;
  height: number;
  /** Seconds since the scene started. Frozen when motion is reduced. */
  time: number;
  moment: Moment<S>;
  mood: Mood;
  /** Seconds since the mood last changed. */
  moodTime: number;
  /** Places to blame when the mood is `fail`. */
  bad: readonly number[];
  font: string;
}

/** Draws one world. Scenes keep no state: the same input draws the same picture. */
export interface Scene<S> {
  /** Smallest size, in art pixels, that fits everything. */
  minSize(state: S): { width: number; height: number };
  draw(ctx: CanvasRenderingContext2D, frame: SceneFrame<S>): void;
  /** What a screen reader says about the picture. */
  describe(state: S): string;
}

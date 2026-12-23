import type { Frame } from "@/engine/interpreter";

/** What the scene should draw right now: `t` goes from 0 to 1 during a frame. */
export interface Moment<S> {
  before: S;
  after: S;
  frame?: Frame<S>;
  t: number;
}

export interface PlayerView {
  /** Frames finished or being shown. 0 means nothing has happened yet. */
  index: number;
  total: number;
  playing: boolean;
  done: boolean;
}

/** Seconds each kind of frame takes at normal speed. */
const SECONDS = { block: 0.16, look: 0.42, act: 0.62 } as const;

/**
 * Plays back recorded frames. It has no timers of its own: the scene calls
 * `tick` on every animation frame, so there is only one clock.
 */
export class Player<S> {
  private position = 0;
  private playing = false;
  /** Set by `step`: play up to this frame, then pause. */
  private stopAt: number | null = null;
  private listeners = new Set<() => void>();
  private view: PlayerView;
  private speed = 1;

  constructor(
    private readonly start: S,
    private readonly frames: Frame<S>[],
  ) {
    this.view = this.makeView();
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  /** The same object until something changes, as React expects. */
  getView = () => this.view;

  play = () => {
    if (this.position >= this.frames.length) this.position = 0;
    this.stopAt = null;
    this.playing = true;
    this.update();
  };

  pause = () => {
    this.playing = false;
    this.stopAt = null;
    this.update();
  };

  /** Shows the next frame, then waits. */
  step = () => {
    if (this.position >= this.frames.length) return;
    this.position = Math.ceil(this.position);
    if (this.position >= this.frames.length) return this.update();
    this.stopAt = this.position + 1;
    this.playing = true;
    this.update();
  };

  setSpeed = (speed: number) => void (this.speed = speed);

  seek = (index: number) => {
    this.position = Math.min(Math.max(Math.round(index), 0), this.frames.length);
    this.playing = false;
    this.stopAt = null;
    this.update();
  };

  tick = (seconds: number) => {
    if (!this.playing) return;
    const end = this.stopAt ?? this.frames.length;
    let left = seconds * this.speed;
    while (left > 0 && this.position < end) {
      const i = Math.floor(this.position);
      const length = SECONDS[this.frames[i].kind];
      const rest = (i + 1 - this.position) * length;
      if (left < rest) {
        this.position += left / length;
        left = 0;
      } else {
        this.position = i + 1;
        left -= rest;
      }
    }
    if (this.position >= end) {
      this.playing = false;
      this.stopAt = null;
    }
    this.update();
  };

  getMoment = (): Moment<S> => {
    const i = Math.floor(this.position);
    const t = this.position - i;
    // Between frames, keep showing the one that just finished.
    if (t === 0) {
      const last = this.frames[i - 1];
      const state = last?.state ?? this.start;
      return { before: state, after: state, frame: last, t: 1 };
    }
    return { before: this.frames[i - 1]?.state ?? this.start, after: this.frames[i].state, frame: this.frames[i], t };
  };

  private makeView(): PlayerView {
    const total = this.frames.length;
    return {
      index: Math.ceil(this.position),
      total,
      playing: this.playing,
      done: this.position >= total && !this.playing,
    };
  }

  private update() {
    const next = this.makeView();
    const old = this.view;
    if (old.index === next.index && old.playing === next.playing && old.done === next.done) return;
    this.view = next;
    this.listeners.forEach((l) => l());
  }
}

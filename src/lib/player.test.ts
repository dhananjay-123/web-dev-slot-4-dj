import { describe, expect, it, vi } from "vitest";
import type { Frame } from "@/engine/interpreter";
import { Player } from "./player";

const frame = (state: number, kind: Frame<number>["kind"] = "act"): Frame<number> => ({ kind, state, focus: [], vars: {} });
const make = () => new Player(0, [frame(1), frame(2), frame(3)]);

describe("player", () => {
  it("starts before the first frame", () => {
    const p = make();
    expect(p.getView()).toEqual({ index: 0, total: 3, playing: false, done: false });
    expect(p.getMoment()).toMatchObject({ before: 0, after: 0 });
  });

  it("plays to the end, however uneven the ticks are", () => {
    const p = make();
    p.play();
    p.tick(0.3);
    expect(p.getMoment()).toMatchObject({ before: 0, after: 1 });
    p.tick(100);
    expect(p.getView()).toMatchObject({ index: 3, playing: false, done: true });
    expect(p.getMoment().after).toBe(3);
  });

  it("restarts when played again at the end", () => {
    const p = make();
    p.seek(3);
    p.play();
    expect(p.getView()).toMatchObject({ index: 0, playing: true });
  });

  it("steps one frame at a time, even when clicked quickly", () => {
    const p = make();
    p.step();
    p.tick(0.1);
    p.step();
    p.tick(10);
    expect(p.getView()).toMatchObject({ index: 2, playing: false });
    p.step();
    p.tick(10);
    p.step();
    expect(p.getView()).toMatchObject({ index: 3, done: true });
  });

  it("keeps seeks in range and pauses", () => {
    const p = make();
    p.play();
    p.seek(99);
    expect(p.getView()).toMatchObject({ index: 3, playing: false });
    p.seek(-5);
    expect(p.getView().index).toBe(0);
  });

  it("only tells listeners when something they can see changed", () => {
    const p = make();
    const listener = vi.fn();
    p.play();
    const stop = p.subscribe(listener);
    p.tick(0.01);
    expect(listener).toHaveBeenCalledTimes(1);
    p.tick(0.01);
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    p.pause();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("handles programs that did nothing", () => {
    const p = new Player(7, []);
    p.play();
    p.tick(1);
    expect(p.getView()).toMatchObject({ done: true, total: 0 });
    expect(p.getMoment().after).toBe(7);
  });
});

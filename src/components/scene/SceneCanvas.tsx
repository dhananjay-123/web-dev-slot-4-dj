"use client";

import { useEffect, useRef } from "react";
import type { Moment } from "@/lib/player";
import type { Mood, Scene } from "./types";

export interface SceneCanvasProps<S> {
  scene: Scene<S>;
  /** Called on every animation frame, with the seconds since the last one. */
  tick?: (seconds: number) => void;
  moment: () => Moment<S>;
  mood?: Mood;
  bad?: readonly number[];
  /** State to describe to screen readers. */
  described: S;
  className?: string;
}

const NONE: readonly number[] = [];

export function SceneCanvas<S>(props: SceneCanvasProps<S>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d", { alpha: false })!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const font = getComputedStyle(canvas).fontFamily;
    let id = 0;
    let last = performance.now();
    let time = 0;
    let mood: Mood = "idle";
    let moodSince = 0;
    let visible = true;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
    };

    const draw = (now: number) => {
      id = requestAnimationFrame(draw);
      // A long pause (such as a hidden tab) must not skip the whole animation.
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const p = latest.current;
      p.tick?.(dt);
      if (!visible) return;
      time += dt;
      const nextMood = p.mood ?? "idle";
      if (nextMood !== mood) {
        mood = nextMood;
        moodSince = time;
      }
      const moment = p.moment();
      const min = p.scene.minSize(moment.after);
      const exact = Math.min(canvas.width / min.width, canvas.height / min.height);
      // Whole numbers keep the pixels square. Tiny screens shrink to fit instead.
      const scale = exact >= 1 ? Math.floor(exact) : exact;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.imageSmoothingEnabled = false;
      p.scene.draw(ctx, {
        width: Math.ceil(canvas.width / scale),
        height: Math.ceil(canvas.height / scale),
        time: reduced.matches ? 0 : time,
        moment,
        mood,
        moodTime: reduced.matches ? 9 : time - moodSince,
        bad: p.bad ?? NONE,
        font,
      });
    };

    const sizes = new ResizeObserver(resize);
    const views = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    resize();
    sizes.observe(canvas);
    views.observe(canvas);
    id = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(id);
      sizes.disconnect();
      views.disconnect();
    };
  }, []);

  return (
    <canvas ref={canvasRef} role="img" aria-label={props.scene.describe(props.described)} className={`font-sans block ${props.className ?? ""}`} />
  );
}

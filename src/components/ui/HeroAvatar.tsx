"use client";

import { useEffect, useRef } from "react";
import { person } from "../scene/art";

/** One of the blocky students, as a profile picture. */
export function HeroAvatar({ hero, className = "size-10" }: { hero: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    ctx.fillStyle = "#55aaff";
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = "#62c93e";
    ctx.fillRect(0, 14, 16, 2);
    person(ctx, hero, 8, 25, "calm");
  }, [hero]);
  return <canvas ref={ref} width={16} height={16} aria-hidden="true" className={`shrink-0 border-2 border-bg-deep [image-rendering:pixelated] ${className}`} />;
}

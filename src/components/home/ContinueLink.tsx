"use client";

import Link from "next/link";
import { useSaved } from "@/lib/useSaved";
import type { LevelSummary } from "@/levels/types";
import { PixelIcon } from "../ui/PixelIcon";

/** Goes to the first level that isn't solved yet. */
export function ContinueLink({ levels }: { levels: LevelSummary[] }) {
  const { stars } = useSaved();
  const next = levels.find((l) => !stars[l.slug]) ?? levels[0];
  return <Link href={`/play/${next.slug}`} className="btn btn-main text-lg"><PixelIcon name="play" /> {next === levels[0] ? "Play" : "Continue with"} level {next.number}</Link>;
}

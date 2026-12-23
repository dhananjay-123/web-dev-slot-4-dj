"use client";

import Link from "next/link";
import { isDue } from "@/lib/review";
import { shortDate } from "@/lib/stats";
import { useSaved, useToday } from "@/lib/useSaved";
import type { LevelSummary } from "@/levels/types";
import { PixelIcon } from "../ui/PixelIcon";

/** What to repeat today. `quiet` hides it when there is nothing to do. */
export function DueCard({ levels, quiet = false }: { levels: LevelSummary[]; quiet?: boolean }) {
  const { reviews } = useSaved();
  const today = useToday();
  if (!today) return null;
  const known = levels.filter((l) => reviews[l.slug]);
  const due = known.filter((l) => isDue(reviews[l.slug], today));
  if (!due.length && quiet) return null;

  if (due.length) {
    return (
      <section aria-labelledby="due" className="slot slot-active flex flex-wrap items-center gap-x-6 gap-y-4 p-4 sm:p-5">
        <div className="min-w-0 flex-1 basis-64">
          <h2 id="due" className="font-pixel text-2xl text-amber">Revise today</h2>
          <p className="mt-1 leading-snug">{due.map((l) => l.concept).join(", ")}. Rebuild {due.length === 1 ? "it" : "them"} from memory before {due.length === 1 ? "it fades" : "they fade"}.</p>
        </div>
        <Link href={`/revise/${due[0].slug}`} className="btn btn-main">
          <PixelIcon name="play" /> Start revising ({due.length})
        </Link>
      </section>
    );
  }
  const next = known.map((l) => reviews[l.slug].due).sort()[0];
  return (
    <section aria-labelledby="due" className="slot p-4 sm:p-5">
      <h2 id="due" className="font-pixel text-2xl text-mint">{next ? "Nothing to revise today" : "Revision starts after your first win"}</h2>
      <p className="mt-1 leading-snug text-muted">
        {next ? `Your next revision is on ${shortDate(next)}.` : "Solved levels come back after 1, 3, 7, 16, 35 and 90 days, so the idea moves into long-term memory."}
      </p>
    </section>
  );
}

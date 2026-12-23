"use client";

import Link from "next/link";
import { useState } from "react";
import type { Difficulty, Pack } from "@/levels/types";
import { useSaved } from "@/lib/useSaved";
import { Stars } from "../ui/Stars";

const FILTERS = ["all", "to do", "solved", "easy", "medium", "hard"] as const;
type Filter = (typeof FILTERS)[number];
const DIFFICULTY_COLOR: Record<Difficulty, string> = { easy: "text-mint", medium: "text-amber", hard: "text-danger" };

export function LevelMap({ packs }: { packs: Pack[] }) {
  const { stars } = useSaved();
  const [filter, setFilter] = useState<Filter>("all");
  const shown = (l: Pack["levels"][number]) =>
    filter === "all" || filter === l.difficulty || (filter === "solved" && Boolean(stars[l.slug])) || (filter === "to do" && !stars[l.slug]);
  const next = packs.flatMap((p) => p.levels).find((l) => !stars[l.slug])?.slug;

  return (
    <>
      <div role="group" aria-label="Show levels" className="mt-5 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={`slot min-h-11 px-3 font-semibold first-letter:uppercase ${filter === f ? "slot-active" : "text-muted hover:text-text"}`}>{f}</button>
        ))}
      </div>
      {packs.map((pack) => <PackLevels key={pack.id} pack={pack} levels={pack.levels.filter(shown)} stars={stars} next={next} />)}
    </>
  );
}

function PackLevels({ pack, levels, stars, next }: { pack: Pack; levels: Pack["levels"]; stars: Readonly<Record<string, number>>; next?: string }) {
    const earned = pack.levels.reduce((sum, l) => sum + (stars[l.slug] ?? 0), 0);
    return (
      <section aria-labelledby={pack.id} className="mt-8">
        <div className="mb-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h3 id={pack.id} className="font-pixel text-2xl text-amber">{pack.title}</h3>
          <p className="text-muted">{pack.blurb}</p>
          <p className="font-semibold text-mint sm:ml-auto">{earned} / {pack.levels.length * 3} stars</p>
        </div>
        <ol className="grid grid-cols-1 gap-3 xs:grid-cols-2 lg:grid-cols-4">
          {levels.map((l) => (
            <li key={l.slug}>
              <Link href={`/play/${l.slug}`} className={`slot flex h-full min-h-32 flex-col p-4 hover:bg-moss-light ${l.slug === next ? "slot-active" : ""}`}>
                <span className="flex items-start justify-between text-3xl font-extrabold text-mint">
                  {l.number}
                  {l.slug === next && <span className="bg-amber px-2 font-pixel text-base font-semibold text-bg-deep">{l.number === 1 ? "Start here" : "Up next"}</span>}
                </span>
                <span className="mt-2 text-lg leading-tight font-semibold">{l.title}</span>
                <span className="mb-3 text-sm text-muted">{l.concept} · <span className={DIFFICULTY_COLOR[l.difficulty]}>{l.difficulty}</span></span>
                <span className="mt-auto"><Stars count={stars[l.slug] ?? 0} /></span>
              </Link>
            </li>
          ))}
        </ol>
        {!levels.length && <p className="slot p-6 text-center text-muted">Nothing here with this filter.</p>}
      </section>
    );
}

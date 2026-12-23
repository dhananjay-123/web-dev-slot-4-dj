"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import type { Pack } from "@/levels/types";
import { getServerStars, getStars, subscribeStars } from "@/lib/progress";
import { Stars } from "../ui/Stars";

export function LevelMap({ packs }: { packs: Pack[] }) {
  const stars = useSyncExternalStore(subscribeStars, getStars, getServerStars);
  const next = packs.flatMap((p) => p.levels).find((l) => !stars[l.slug])?.slug;

  return packs.map((pack) => {
    const earned = pack.levels.reduce((sum, l) => sum + (stars[l.slug] ?? 0), 0);
    return (
      <section key={pack.id} aria-labelledby={pack.id} className="mt-8">
        <div className="mb-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h3 id={pack.id} className="font-pixel text-2xl text-amber">{pack.title}</h3>
          <p className="text-muted">{pack.blurb}</p>
          <p className="font-semibold text-mint sm:ml-auto">{earned} / {pack.levels.length * 3} stars</p>
        </div>
        <ol className="grid grid-cols-1 gap-3 xs:grid-cols-2 lg:grid-cols-4">
          {pack.levels.map((l) => (
            <li key={l.slug}>
              <Link href={`/play/${l.slug}`} className={`slot flex h-full min-h-32 flex-col p-4 hover:bg-moss-light ${l.slug === next ? "slot-active" : ""}`}>
                <span className="flex items-start justify-between text-3xl font-extrabold text-mint">
                  {l.number}
                  {l.slug === next && <span className="bg-amber px-2 font-pixel text-base font-semibold text-bg-deep">{l.number === 1 ? "Start here" : "Up next"}</span>}
                </span>
                <span className="mt-2 text-lg leading-tight font-semibold">{l.title}</span>
                <span className="mb-3 text-sm text-muted">{l.concept}</span>
                <span className="mt-auto"><Stars count={stars[l.slug] ?? 0} /></span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
    );
  });
}

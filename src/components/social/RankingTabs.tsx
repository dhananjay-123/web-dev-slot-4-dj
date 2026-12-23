"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Pack } from "@/levels/types";

/** Switches between the overall ranking and one level. */
export function RankingTabs({ packs, current }: { packs: Pack[]; current?: string }) {
  const router = useRouter();
  return (
    <nav aria-label="Rankings" className="mb-5 flex flex-wrap items-center gap-2">
      <Link href="/leaderboard" aria-current={current ? undefined : "page"} className={`slot flex min-h-11 items-center px-4 font-semibold ${current ? "text-muted hover:text-text" : "slot-active"}`}>Overall</Link>
      <select
        aria-label="Ranking of one level"
        value={current ?? ""}
        onChange={(e) => router.push(e.target.value ? `/leaderboard/${e.target.value}` : "/leaderboard")}
        className={`slot min-h-11 min-w-0 flex-1 px-3 font-semibold sm:max-w-xs ${current ? "slot-active" : ""}`}
      >
        <option value="" className="bg-bg-deep">Choose a level</option>
        {packs.map((p) => (
          <optgroup key={p.id} label={p.title} className="bg-bg-deep">
            {p.levels.map((l) => <option key={l.slug} value={l.slug}>{l.number}. {l.title}</option>)}
          </optgroup>
        ))}
      </select>
    </nav>
  );
}

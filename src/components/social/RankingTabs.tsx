import Link from "next/link";
import type { LevelSummary } from "@/levels/types";

export function RankingTabs({ levels, current }: { levels: LevelSummary[]; current?: string }) {
  const tabs = [{ href: "/leaderboard", name: "Overall", here: !current }, ...levels.map((l) => ({ href: `/leaderboard/${l.slug}`, name: `${l.number}. ${l.title}`, here: current === l.slug }))];
  return (
    <nav aria-label="Rankings" className="-mx-4 mb-5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
        {tabs.map((t) => (
          <li key={t.href}><Link href={t.href} aria-current={t.here ? "page" : undefined} className={`slot flex min-h-11 items-center px-3 font-semibold whitespace-nowrap ${t.here ? "slot-active" : "text-muted hover:text-text"}`}>{t.name}</Link></li>
        ))}
      </ul>
    </nav>
  );
}

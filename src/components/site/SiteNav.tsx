"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { catchUp, useMe } from "@/lib/remote";
import { isDue } from "@/lib/review";
import { useUnread } from "@/lib/unread";
import { useSaved, useToday } from "@/lib/useSaved";
import { type IconName, PixelIcon } from "../ui/PixelIcon";

const LINKS: { href: string; name: string; icon: IconName; at: RegExp }[] = [
  { href: "/", name: "Levels", icon: "blocks", at: /^\/$/ },
  { href: "/leaderboard", name: "Ranking", icon: "trophy", at: /^\/(leaderboard|u\/)/ },
  { href: "/news", name: "News", icon: "bell", at: /^\/(news|events)/ },
  { href: "/profile", name: "Profile", icon: "person", at: /^\/profile/ },
];

/** In the header on large screens, and at the bottom, within reach of a thumb, on phones. */
export function SiteNav() {
  const path = usePathname();
  const { reviews } = useSaved();
  const today = useToday();
  const unread = useUnread();
  const me = useMe();
  const due = today ? Object.values(reviews).filter((r) => isDue(r, today)).length : 0;

  useEffect(() => {
    if (me) catchUp(me);
    // Only when a player signs in, not each time their numbers change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.username]);

  return (
    <nav aria-label="Main" className="max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-30 max-sm:border-t max-sm:border-line max-sm:bg-bg-deep max-sm:pb-[env(safe-area-inset-bottom)]">
      <ul className="flex sm:gap-1">
        {[...LINKS, ...(me?.admin ? [{ href: "/admin", name: "Admin", icon: "code" as const, at: /^\/admin/ }] : [])].map((l) => {
          const here = l.at.test(path);
          const badge = l.name === "Profile" ? due : l.name === "News" ? unread : 0;
          const what = l.name === "Profile" ? "to revise" : "new";
          return (
            <li key={l.href} className="max-sm:flex-1">
              <Link
                href={l.href}
                aria-current={here ? "page" : undefined}
                className={`flex min-h-11 items-center gap-2 px-3 font-semibold max-sm:min-h-14 max-sm:flex-col max-sm:justify-center max-sm:gap-1 max-sm:px-1 max-sm:text-xs ${here ? "text-mint sm:shadow-[inset_0_-3px] sm:shadow-mint" : "text-muted hover:text-text"}`}
              >
                <span className="relative sm:mr-0.5">
                  <PixelIcon name={l.icon} />
                  {badge > 0 && <span className="absolute -top-2.5 left-3 sm:hidden min-w-4.5 bg-coral px-1 text-center text-xs leading-4.5 font-bold text-bg-deep" aria-hidden="true">{badge}</span>}
                </span>
                {l.name}
                {badge > 0 && <span className="min-w-5 bg-coral px-1 text-center text-xs leading-5 font-bold text-bg-deep max-sm:hidden" aria-hidden="true">{badge}</span>}
                {badge > 0 && <span className="sr-only">({badge} {what})</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

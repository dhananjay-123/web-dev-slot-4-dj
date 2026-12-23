"use client";

import { eventPhase } from "@/lib/platform";
import { useNews } from "@/lib/remote";
import { useNow } from "@/lib/useNow";
import { EventCard } from "./EventCard";
import { NewsLink } from "./NewsFeed";

/** The pinned announcement and any event that is on, at the top of the home page. */
export function NewsBanner() {
  const news = useNews();
  const now = useNow();
  if (!news || !now) return null;
  const pinned = news.announcements.find((a) => a.pinned);
  const event = news.events.filter((e) => eventPhase(e, now) !== "over").sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
  if (!pinned && !event) return null;
  return (
    <div className="mb-8 grid gap-3">
      {pinned && (
        <section aria-label="Announcement" className="slot border-amber/70! p-4">
          <p className="font-semibold text-amber">{pinned.title}</p>
          <p className="mt-1 leading-snug whitespace-pre-line">{pinned.body}</p>
          {pinned.link && <p className="mt-2"><NewsLink link={pinned.link} /></p>}
        </section>
      )}
      {event && <EventCard event={event} />}
    </div>
  );
}

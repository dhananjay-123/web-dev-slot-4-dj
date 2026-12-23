"use client";

import Link from "next/link";
import { eventPhase, type GameEvent, roughly } from "@/lib/platform";
import { useNow } from "@/lib/useNow";

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", ...(new Date(iso).getFullYear() !== new Date().getFullYear() && { year: "numeric" }) });

/** "Live, ends in 3 hours". Worked out in the browser, because the page itself is cached. */
export function EventStatus({ event }: { event: GameEvent }) {
  const now = useNow();
  if (!now) return <span className="inline-block h-7" />;
  const phase = eventPhase(event, now);
  if (phase === "live") return <span className="inline-block bg-mint px-2 py-0.5 font-semibold text-bg-deep">Live, ends in {roughly(Date.parse(event.ends_at) - now)}</span>;
  if (phase === "soon") return <span className="inline-block bg-amber px-2 py-0.5 font-semibold text-bg-deep">Starts in {roughly(Date.parse(event.starts_at) - now)}</span>;
  return <span className="inline-block bg-slot px-2 py-0.5 font-semibold">Finished</span>;
}

export function EventDates({ event }: { event: GameEvent }) {
  const now = useNow();
  return <span className="text-muted">{now ? `${when(event.starts_at)} to ${when(event.ends_at)}` : " "}</span>;
}

export function EventCard({ event }: { event: GameEvent }) {
  return (
    <Link href={`/events/${event.slug}`} className="slot grid gap-2 p-4 hover:bg-moss-light">
      <span className="text-sm"><EventStatus event={event} /></span>
      <span className="font-pixel text-2xl text-aqua">{event.title}</span>
      <span className="leading-snug">{event.blurb}</span>
      <span className="text-sm"><EventDates event={event} /></span>
    </Link>
  );
}

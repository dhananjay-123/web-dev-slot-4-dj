import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { EventDates, EventStatus } from "@/components/social/EventCard";
import { Ranking } from "@/components/social/Ranking";
import { getPacks } from "@/levels/load";
import { getEvent, getEventLeaderboard } from "@/server/queries";

export const revalidate = 30;
export const generateStaticParams = () => [];

const find = cache((slug: string) => (/^[a-z0-9-]{3,50}$/.test(slug) ? getEvent(slug) : null));

export async function generateMetadata({ params }: PageProps<"/events/[slug]">): Promise<Metadata> {
  const event = await find((await params).slug);
  return event ? { title: event.title, description: event.blurb } : { title: "Event not found" };
}

export default async function EventPage({ params }: PageProps<"/events/[slug]">) {
  const event = await find((await params).slug);
  if (!event) notFound();
  const rows = await getEventLeaderboard(event.id);
  const levels = getPacks().flatMap((p) => p.levels).filter((l) => event.level_slugs.includes(l.slug));
  return (
    <>
      <p><EventStatus event={event} /></p>
      <h1 className="mt-3 font-pixel text-4xl text-aqua sm:text-5xl">{event.title}</h1>
      <p className="mt-3 max-w-[60ch] text-lg leading-relaxed">{event.blurb}</p>
      <p className="mt-2"><EventDates event={event} /></p>
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_1.4fr]">
        <section aria-labelledby="levels">
          <h2 id="levels" className="font-pixel text-2xl">Levels</h2>
          <p className="mb-4 text-muted">Everyone starts from zero. Solve each level while the event is on, even if you solved it before. You need to be signed in.</p>
          <ul className="grid gap-2">
            {levels.map((l) => (
              <li key={l.slug}><Link href={`/play/${l.slug}`} className="slot flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-moss-light"><span className="text-xl font-extrabold text-mint">{l.number}</span><span className="font-semibold">{l.title}</span><span className="ml-auto text-sm text-muted">{l.concept}</span></Link></li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="ranking">
          <h2 id="ranking" className="mb-4 font-pixel text-2xl">Event ranking</h2>
          <Ranking caption={`Ranking of ${event.title}`} columns={["Solved", "Stars", "Points"]} rows={rows && rows.map((r) => ({ ...r, values: [r.solved, r.stars, r.points] }))} empty="No results yet." />
        </section>
      </div>
    </>
  );
}

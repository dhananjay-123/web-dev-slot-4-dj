import type { Metadata } from "next";
import { EventCard } from "@/components/social/EventCard";
import { NewsFeed } from "@/components/social/NewsFeed";
import { PushToggle } from "@/components/social/PushToggle";
import { getNews } from "@/server/queries";

export const revalidate = 60;
export const metadata: Metadata = { title: "News and events" };

export default async function NewsPage() {
  const news = await getNews();
  return (
    <>
      <h1 className="mb-6 font-pixel text-4xl sm:text-5xl">News and events</h1>
      <div className="grid items-start gap-8 lg:grid-cols-[1.5fr_1fr]">
        <section aria-label="Announcements"><NewsFeed announcements={news?.announcements ?? []} /></section>
        <div className="grid gap-4 max-lg:order-first">
          <PushToggle />
          <h2 className="font-pixel text-2xl">Events</h2>
          {news?.events.length ? news.events.map((e) => <EventCard key={e.id} event={e} />) : <p className="slot p-6 text-center text-muted">No events planned right now.</p>}
        </div>
      </div>
    </>
  );
}

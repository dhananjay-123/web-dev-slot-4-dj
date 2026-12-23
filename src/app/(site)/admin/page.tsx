import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AnnouncementAdmin, EventAdmin } from "@/components/admin/AdminForms";
import { DailyPlayers } from "@/components/admin/DailyPlayers";
import { getPacks } from "@/levels/load";
import { accountsOpen, type Announcement, type GameEvent } from "@/lib/platform";
import { currentUser, userDb } from "@/server/db";
import { pushReady } from "@/server/push";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
// Sending notifications can take a while.
export const maxDuration = 60;

interface Stats {
  players: number;
  solves: number;
  subscribers: number;
  days: { day: string; players: number }[];
  levels: Record<string, { solved: number; stars: number }>;
}

export default async function AdminPage() {
  if (!accountsOpen) notFound();
  const db = await userDb();
  if (!(await currentUser(db))) notFound();
  // The database refuses this to anyone who isn't an admin.
  const { data, error } = await db.rpc("admin_stats");
  if (error?.code === "42501") notFound();
  if (error) throw new Error(`Reading the statistics failed: ${error.message}`);
  const stats = data as Stats;
  const [news, events] = await Promise.all([
    db.from("announcements").select("*").order("publish_at", { ascending: false }).limit(50),
    db.from("events").select("*").order("starts_at", { ascending: false }).limit(50),
  ]);
  if (news.error || events.error) throw new Error("Reading news and events failed.");
  const levels = getPacks().flatMap((p) => p.levels);

  return (
    <div className="grid gap-6">
      <h1 className="font-pixel text-4xl sm:text-5xl">Admin</h1>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Players", stats.players], ["Active today", stats.days.at(-1)?.players ?? 0], ["Levels solved", stats.solves], ["Get notifications", stats.subscribers]].map(([label, value]) => (
          <div key={label} className="panel p-4"><dt className="text-muted">{label}</dt><dd className="mt-1 text-4xl font-extrabold">{value.toLocaleString("en-IN")}</dd></div>
        ))}
      </dl>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <DailyPlayers days={stats.days} />
        <section aria-labelledby="where" className="panel p-4 sm:p-5">
          <h2 id="where" className="font-pixel text-2xl">Where players get to</h2>
          <p className="mb-3 text-muted">A big drop marks a level that is too hard.</p>
          <table className="w-full">
            <thead className="text-sm text-muted"><tr><th scope="col" className="py-1 text-left font-semibold">Level</th><th scope="col" className="text-right font-semibold">Solved by</th><th scope="col" className="text-right font-semibold">Stars</th></tr></thead>
            <tbody className="divide-y divide-line/50">
              {levels.map((l) => (
                <tr key={l.slug}><th scope="row" className="py-2 text-left font-normal">{l.number}. {l.title}</th><td className="text-right tabular-nums">{stats.levels[l.slug]?.solved ?? 0}</td><td className="text-right tabular-nums">{stats.levels[l.slug]?.stars ?? "–"}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
      <AnnouncementAdmin list={news.data as Announcement[]} pushReady={pushReady()} subscribers={stats.subscribers} />
      <EventAdmin list={events.data as GameEvent[]} levels={levels} />
    </div>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ProfileView } from "@/components/profile/ProfileView";
import { getPacks } from "@/levels/load";
import { USERNAME } from "@/lib/platform";
import { getPlayer } from "@/server/queries";

export const revalidate = 60;
export const generateStaticParams = () => [];

const find = cache((name: string) => (USERNAME.test(name) ? getPlayer(name) : null));

export async function generateMetadata({ params }: PageProps<"/u/[name]">): Promise<Metadata> {
  const player = await find((await params).name);
  return { title: player?.username ?? "Player not found" };
}

export default async function PlayerPage({ params }: PageProps<"/u/[name]">) {
  const player = await find((await params).name);
  if (!player) notFound();
  const joined = new Date(player.created_at).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  return (
    <ProfileView
      levels={getPacks().flatMap((p) => p.levels)}
      // The server counts Indian days. This format gives 2026-12-23.
      today={new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })}
      data={{
        name: player.username,
        hero: player.hero,
        place: player.place,
        subtitle: `Joined ${joined}`,
        stars: Object.fromEntries(player.solves.map((s) => [s.slug, s.stars])),
        days: player.days,
      }}
    />
  );
}

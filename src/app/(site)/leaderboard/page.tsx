import type { Metadata } from "next";
import { Ranking } from "@/components/social/Ranking";
import { RankingTabs } from "@/components/social/RankingTabs";
import { getPacks } from "@/levels/load";
import { getLeaderboard } from "@/server/queries";

export const revalidate = 60;
export const metadata: Metadata = { title: "Ranking", description: "The players with the most points." };

export default async function LeaderboardPage() {
  const rows = await getLeaderboard();
  return (
    <>
      <h1 className="font-pixel text-4xl sm:text-5xl">Ranking</h1>
      <p className="mt-2 mb-6 max-w-[60ch] text-muted">Each star gives 10, 20 or 30 points, depending on the difficulty. Every winning program is run again on our server before it counts.</p>
      <RankingTabs levels={getPacks().flatMap((p) => p.levels)} />
      <Ranking
        caption="Players by points"
        columns={["Solved", "Stars", "Points"]}
        rows={rows && rows.map((r) => ({ ...r, values: [r.solved, r.stars, r.points] }))}
        empty="Nobody is here yet. Solve a level and take first place!"
      />
    </>
  );
}

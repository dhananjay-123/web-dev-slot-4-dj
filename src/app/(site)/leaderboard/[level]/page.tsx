import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Ranking } from "@/components/social/Ranking";
import { RankingTabs } from "@/components/social/RankingTabs";
import { getPacks } from "@/levels/load";
import { getLevelLeaderboard } from "@/server/queries";

export const revalidate = 60;
export const dynamicParams = false;
const levels = () => getPacks().flatMap((p) => p.levels);
export const generateStaticParams = () => levels().map(({ slug }) => ({ level: slug }));

export async function generateMetadata({ params }: PageProps<"/leaderboard/[level]">): Promise<Metadata> {
  const { level } = await params;
  return { title: `Ranking: ${levels().find((l) => l.slug === level)?.title}` };
}

export default async function LevelRankingPage({ params }: PageProps<"/leaderboard/[level]">) {
  const { level: slug } = await params;
  const level = levels().find((l) => l.slug === slug);
  if (!level) notFound();
  const rows = await getLevelLeaderboard(slug);
  return (
    <>
      <h1 className="font-pixel text-4xl sm:text-5xl">{level.title}</h1>
      <p className="mt-2 mb-6 max-w-[60ch] text-muted">The most stars first, then the fewest steps, then the fewest blocks. <Link href={`/play/${slug}`} className="text-mint underline underline-offset-4">Play this level</Link></p>
      <RankingTabs packs={getPacks()} current={slug} />
      <Ranking
        caption={`Best results on ${level.title}`}
        columns={["Stars", "Blocks", "Steps"]}
        rows={rows && rows.map((r) => ({ ...r, values: [r.stars, r.blocks, r.steps] }))}
        empty="Nobody has solved this one yet. Be the first!"
      />
    </>
  );
}

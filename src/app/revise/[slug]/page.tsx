import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Game } from "@/components/game/Game";
import { getLevel, getPacks } from "@/levels/load";

export const dynamicParams = false;
export const generateStaticParams = () => getPacks().flatMap((p) => p.levels.map(({ slug }) => ({ slug })));

export async function generateMetadata({ params }: PageProps<"/revise/[slug]">): Promise<Metadata> {
  const level = getLevel((await params).slug);
  return { title: level ? `Revise: ${level.title}` : undefined, robots: { index: false } };
}

/** The same level with an empty board: rebuild the answer from memory. */
export default async function RevisePage({ params }: PageProps<"/revise/[slug]">) {
  const level = getLevel((await params).slug);
  if (!level) notFound();
  return <Game key={level.slug} level={level} revise />;
}

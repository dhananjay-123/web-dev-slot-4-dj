import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Game } from "@/components/game/Game";
import { getLevel, getPacks } from "@/levels/load";

// Every level becomes a static page. Anything else is a 404.
export const dynamicParams = false;
export const generateStaticParams = () => getPacks().flatMap((p) => p.levels.map(({ slug }) => ({ slug })));

export async function generateMetadata({ params }: PageProps<"/play/[slug]">): Promise<Metadata> {
  const level = getLevel((await params).slug);
  return level ? { title: level.title, description: `${level.concept}: ${level.task}` } : {};
}

export default async function PlayPage({ params }: PageProps<"/play/[slug]">) {
  const level = getLevel((await params).slug);
  if (!level) notFound();
  // The key gives each level a fresh game when moving to the next one.
  return <Game key={level.slug} level={level} />;
}

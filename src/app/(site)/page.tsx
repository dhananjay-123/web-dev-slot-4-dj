import { ContinueLink } from "@/components/home/ContinueLink";
import { DemoPanel } from "@/components/home/DemoPanel";
import { LevelMap } from "@/components/home/LevelMap";
import { DueCard } from "@/components/site/DueCard";
import { NewsBanner } from "@/components/social/NewsBanner";
import { getPacks } from "@/levels/load";

export default function Home() {
  const packs = getPacks();
  return (
    <>
      <NewsBanner />
      <DueCard levels={packs.flatMap((p) => p.levels)} quiet />
      <div className="grid items-center gap-10 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:py-12">
        <div>
          <h1 className="font-pixel text-5xl leading-[1.08] text-balance sm:text-6xl">
            DSA you can see, play and <span className="text-mint">remember.</span>
          </h1>
          <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-muted">
            Build algorithms from blocks and watch them run. Then rebuild them from memory, just before you’d forget. For students starting data structures, algorithms and competitive programming.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <ContinueLink levels={packs.flatMap((p) => p.levels)} />
            <a href="#levels" className="btn text-lg">See all levels</a>
          </div>
          <p className="mt-6 text-muted">Free, no sign-up, works on your phone.</p>
        </div>
        <DemoPanel />
      </div>

      <section id="levels" aria-labelledby="levels-title" className="scroll-mt-4 pt-10">
        <h2 id="levels-title" className="font-pixel text-4xl">Levels</h2>
        <LevelMap packs={packs} />
      </section>
    </>
  );
}

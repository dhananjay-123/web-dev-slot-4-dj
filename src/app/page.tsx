import Link from "next/link";
import { DemoPanel } from "@/components/home/DemoPanel";
import { LevelMap } from "@/components/home/LevelMap";
import { PixelIcon } from "@/components/ui/PixelIcon";
import { getPacks } from "@/levels/load";

const REPO = "https://github.com/open-source-code-camp/web-dev-slot-4";

export default function Home() {
  const packs = getPacks();
  return (
    <div className="grid-bg">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <span className="font-pixel text-2xl">Algo<span className="text-coral">Blocks</span></span>
        <a href={REPO} className="btn btn-quiet">Source on GitHub</a>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="grid items-center gap-10 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:py-12">
          <div>
            <h1 className="font-pixel text-5xl leading-[1.08] text-balance sm:text-6xl">
              Learn algorithms by <span className="text-mint">playing them.</span>
            </h1>
            <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-muted">
              Snap blocks together, press Run, and watch a class of blocky students act out your code. Get it wrong and you’ll see exactly where it went wrong.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href={`/play/${packs[0].levels[0].slug}`} className="btn btn-main text-lg"><PixelIcon name="play" /> Play level 1</Link>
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
      </main>

      <footer className="border-t border-line bg-bg-deep">
        <p className="mx-auto max-w-6xl px-4 py-6 text-muted sm:px-6">
          Built in the open for Open Source Code Camp 2.0. <a href={`${REPO}/blob/main/CONTRIBUTING.md`} className="text-mint underline underline-offset-4">Add your own level</a>
        </p>
      </footer>
    </div>
  );
}

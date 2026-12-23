"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { Program } from "@/engine/ast";
import { stars } from "@/engine/judge";
import { judgeLevel, startState } from "@/levels/play";
import type { Level } from "@/levels/types";
import { Player } from "@/lib/player";
import { markForgotten, recordRun } from "@/lib/progress";
import { sendSolutions, useMe } from "@/lib/remote";
import { isDue } from "@/lib/review";
import { pointsFor, shortDate } from "@/lib/stats";
import { useSaved, useToday } from "@/lib/useSaved";
import { useMedia } from "@/lib/useMedia";
import { scenes } from "../scene";
import { SceneCanvas } from "../scene/SceneCanvas";
import type { Mood } from "../scene/types";
import { Dialog } from "../ui/Dialog";
import { Loader } from "../ui/Loader";
import { PixelIcon } from "../ui/PixelIcon";
import { Stars } from "../ui/Stars";
import type { BlockEditorHandle } from "./BlockEditor";
import { CodeView } from "./CodeView";
import { Lesson } from "./Lesson";
import { Transport } from "./Transport";

// The block editor is by far the largest part, so the page shows up first.
const BlockEditor = dynamic(() => import("./BlockEditor"), { ssr: false, loading: () => <Loader text="Unpacking blocks…" /> });

/** Below this width the blocks go under the scene, with their toolbox at the bottom. */
const SPLIT = "(min-width: 60rem), (max-height: 31rem) and (orientation: landscape)";
const SPEEDS = [1, 2, 4];
/** Moments shown of a loop that never ends. */
const ENDLESS_PREVIEW = 24;

interface Run {
  program: Program;
  judgement: ReturnType<typeof judgeLevel>;
  /** Test being shown. */
  test: number;
  /** Points this run added to the player's total. */
  gained: number;
  firstWin: boolean;
}

type Sheet = "hints" | "code" | "clear" | "lesson" | "forgot";

const testName = (i: number) => (i === 0 ? "This row" : `Secret row ${i}`);

export function Game({ level, revise = false }: { level: Level; revise?: boolean }) {
  const editor = useRef<BlockEditorHandle>(null);
  const [run, setRun] = useState<Run | null>(null);
  // Loads the account early, so that a win can be sent to it.
  useMe();
  const [ready, setReady] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [hints, setHints] = useState(1);
  const [open, setOpen] = useState<Sheet | null>(null);
  /** Looked at the answer while revising, so this one doesn't count. */
  const [peeked, setPeeked] = useState(false);
  const [code, setCode] = useState<Program>([]);
  const split = useMedia(SPLIT);
  const best = useSaved().stars[level.slug] ?? 0;

  const verdict = run?.judgement.verdicts[run.test];
  const player = useMemo(() => {
    if (!verdict) return new Player(startState(level), []);
    const { start, frames, error } = verdict.run;
    // Nobody needs to watch an endless loop for ten minutes to get the point.
    return new Player(start, error?.reason === "too-long" ? frames.slice(0, ENDLESS_PREVIEW) : frames);
  }, [verdict, level]);
  const view = useSyncExternalStore(player.subscribe, player.getView, player.getView);
  const finished = run !== null && view.done;
  const won = finished && run.judgement.passed;
  const mood: Mood = !finished ? "idle" : won ? "win" : verdict?.passed ? "idle" : "fail";
  const moment = player.getMoment();

  useEffect(() => {
    player.setSpeed(speed);
  }, [player, speed]);

  // A new run starts playing by itself, unless it was started with Step.
  const startWith = useRef<"play" | "step">("play");
  useEffect(() => {
    if (run) player[startWith.current]();
  }, [run, player]);

  const readProgram = () => editor.current?.read() ?? [];

  function start(how: "play" | "step") {
    const program = readProgram();
    const judgement = judgeLevel(level, program);
    const { passed, blocks, steps } = judgement;
    const earned = stars(judgement, level.stars);
    if (program.length) {
      recordRun({ slug: level.slug, passed, stars: earned, blocks, steps }, program, revise && !peeked ? "remembered" : "solved");
    }
    // Every win counts, even one that was no better: an event may be on.
    if (passed) sendSolutions([level.slug]);
    startWith.current = how;
    const gained = Math.max(0, pointsFor(level.difficulty, earned) - pointsFor(level.difficulty, best));
    setRun({ program, judgement, test: 0, gained, firstWin: passed && best === 0 });
  }

  function showTest(test: number) {
    startWith.current = "play";
    setRun((r) => r && { ...r, test });
  }

  function press() {
    if (run && !view.done) player.play();
    else start("play");
  }

  function show(what: Sheet) {
    if (what === "code") setCode(readProgram());
    setOpen(what);
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
      <header className="flex items-center gap-2 border-b border-line bg-bg-deep px-2 py-1.5 sm:px-4 short:py-0.5">
        <Link href={revise ? "/profile" : "/#levels"} aria-label={revise ? "Back to your profile" : "All levels"} className="btn btn-quiet btn-icon">
          <PixelIcon name="back" />
        </Link>
        <h1 className="min-w-0 truncate font-pixel text-xl sm:text-2xl">
          <span className="mr-1 font-sans font-extrabold text-mint">{level.number}</span> {level.title}
        </h1>
        <span className="hidden border border-amber/40 bg-amber/10 px-2 py-0.5 text-sm text-amber sm:block">{revise ? "From memory" : level.concept}</span>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <span className="hidden xs:block"><Stars count={best} /></span>
          {revise ? (
            <button type="button" onClick={() => show(peeked ? "lesson" : "forgot")} className="btn btn-quiet px-3">
              <PixelIcon name="bulb" className="size-4.5 text-amber" /> {peeked ? "Recap" : "I forgot"}
            </button>
          ) : (
            <button type="button" onClick={() => show("hints")} className="btn btn-quiet max-sm:btn-icon" aria-label="Hints">
              <PixelIcon name="bulb" className="size-4.5 text-amber" /> <span className="max-sm:hidden">Hints</span>
            </button>
          )}
          <button type="button" onClick={() => show("code")} className="btn btn-quiet max-sm:btn-icon" aria-label="Show as code">
            <PixelIcon name="code" className="size-4.5 text-aqua" /> <span className="max-sm:hidden">Code</span>
          </button>
        </div>
      </header>

      <main className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] split:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] split:grid-rows-1 split:gap-4 split:p-4 short:gap-1 short:p-1">
        <section aria-label="Scene" className="flex min-h-0 flex-col split:panel split:overflow-y-auto">
          <SceneCanvas
            scene={scenes[level.world]}
            tick={player.tick}
            moment={player.getMoment}
            mood={mood}
            bad={verdict?.focus}
            described={moment.after}
            className="h-[27dvh] min-h-40 w-full split:h-auto split:min-h-24 split:flex-1 short:min-h-20"
          />
          <Status level={level} run={run} finished={finished} won={won} revise={revise} peeked={peeked} onShowTest={showTest} onLesson={() => show("lesson")} />
          <Transport
            view={view}
            ready={ready}
            hasRun={run !== null}
            speed={speed}
            onRun={press}
            onPause={player.pause}
            onStep={() => (run && !view.done ? player.step() : start("step"))}
            onSeek={player.seek}
            onReset={() => setRun(null)}
            onSpeed={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])}
          />
        </section>

        <section aria-label="Your blocks" className="relative min-h-0 bg-[#132124] split:panel">
          {split !== null && (
            <BlockEditor
              ref={editor}
              level={level}
              fromMemory={revise}
              compact={!split}
              activeId={finished ? undefined : moment.frame?.blockId}
              errorId={finished ? verdict?.blockId : undefined}
              onEdit={() => setRun(null)}
              onReady={() => setReady(true)}
            />
          )}
          <div className="absolute top-2 right-2 flex gap-1.5">
            <button type="button" onClick={() => editor.current?.undo()} aria-label="Undo" title="Undo" className="btn btn-icon">
              <PixelIcon name="undo" />
            </button>
            <button
              type="button"
              onClick={() => editor.current?.removeSelected() || show("clear")}
              aria-label="Delete the selected block, or start over"
              title="Delete selected block"
              className="btn btn-icon"
            >
              <PixelIcon name="trash" />
            </button>
          </div>
        </section>
      </main>

      <Dialog open={open === "hints"} title="Hints" onClose={() => setOpen(null)}>
        <p className="mb-4 text-muted">{level.story}</p>
        <ol className="grid gap-3">
          {level.hints.slice(0, hints).map((h, i) => (
            <li key={h} className="slot flex gap-3 p-3">
              <span className="text-xl font-extrabold text-amber">{i + 1}</span>
              {h}
            </li>
          ))}
        </ol>
        {hints < level.hints.length && (
          <button type="button" onClick={() => setHints(hints + 1)} className="btn btn-main mt-5">Show another hint</button>
        )}
      </Dialog>
      <Dialog open={open === "lesson"} title="Remember this" onClose={() => setOpen(null)}>
        <Lesson lesson={level.lesson} />
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          {run && <button type="button" onClick={() => show("code")} className="btn"><PixelIcon name="code" /> See it as C++</button>}
          {won && <NextLink level={level} revise={revise} />}
        </div>
      </Dialog>
      <Dialog open={open === "forgot"} title="Forgot it?" onClose={() => setOpen(null)}>
        <p className="text-muted">That’s normal, and exactly why you revise. You’ll see the idea again, and this level comes back tomorrow.</p>
        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <button type="button" onClick={() => setOpen(null)} className="btn">Let me try more</button>
          <button
            type="button"
            onClick={() => {
              markForgotten(level.slug);
              setPeeked(true);
              setOpen("lesson");
            }}
            className="btn btn-main"
          >
            Show me the idea
          </button>
        </div>
      </Dialog>
      <Dialog open={open === "code"} title="Your blocks as code" onClose={() => setOpen(null)}>
        {open === "code" && <CodeView program={code} />}
      </Dialog>
      <Dialog open={open === "clear"} title="Start over?" onClose={() => setOpen(null)}>
        <p className="text-muted">No block is selected. Do you want to clear this level and go back to its first blocks? Your stars stay.</p>
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={() => setOpen(null)} className="btn">Keep my blocks</button>
          <button
            type="button"
            onClick={() => {
              editor.current?.reset();
              setRun(null);
              setOpen(null);
            }}
            className="btn btn-main"
          >
            Start over
          </button>
        </div>
      </Dialog>
    </div>
  );
}

/** Where to go after winning: the next level, or the next thing to revise. */
function NextLink({ level, revise }: { level: Level; revise: boolean }) {
  const { reviews } = useSaved();
  const today = useToday();
  if (!revise) {
    return (
      <Link href={level.next ? `/play/${level.next}` : "/#levels"} className="btn btn-main">
        {level.next ? "Next level" : "All levels"} <PixelIcon name="play" />
      </Link>
    );
  }
  const due = today && Object.keys(reviews).find((slug) => slug !== level.slug && isDue(reviews[slug], today));
  return (
    <Link href={due ? `/revise/${due}` : "/profile"} className="btn btn-main">
      {due ? "Revise next" : "Done for today"} <PixelIcon name="play" />
    </Link>
  );
}

function Status({ level, run, finished, won, revise, peeked, onShowTest, onLesson }: {
  level: Level;
  run: Run | null;
  finished: boolean;
  won: boolean;
  revise: boolean;
  peeked: boolean;
  onLesson: () => void;
  onShowTest: (test: number) => void;
}) {
  const verdict = run?.judgement.verdicts[run.test];
  const failure = run?.judgement.firstFailure ?? -1;
  const results = finished || (run?.test ?? 0) > 0;

  return (
    <div className="border-t border-line bg-moss px-3 py-2 sm:px-4 sm:py-3 short:py-1">
      <div role="status" className="min-h-6 leading-snug">
        {won ? (
          <Won level={level} run={run!} revise={revise} peeked={peeked} onLesson={onLesson} />
        ) : finished && verdict && !verdict.passed ? (
          <p><strong className="text-danger">{run!.test > 0 ? `${testName(run!.test)}: ` : "Oops! "}</strong>{run!.program.length ? verdict.message : "Your program is empty. Tap a block to add it."}</p>
        ) : finished && failure > 0 ? (
          <p><strong className="text-amber">This row works!</strong> But {testName(failure).toLowerCase()} doesn’t. Your blocks have to work for every row.</p>
        ) : (
          <p><strong className="text-mint">Goal:</strong> {level.task}</p>
        )}
      </div>
      {results && !won && (
        <ul className="mt-2 flex flex-wrap gap-2 short:mt-1" aria-label="Test rows">
          {run!.judgement.verdicts.map((v, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => onShowTest(i)}
                aria-pressed={i === run!.test}
                className={`slot flex min-h-11 items-center gap-2 px-3 text-sm font-semibold ${i === run!.test ? "slot-active" : ""}`}
              >
                <PixelIcon name={v.passed ? "check" : "cross"} className={`size-3.5 ${v.passed ? "text-mint" : "text-danger"}`} />
                {i === failure && i !== run!.test ? `Watch ${testName(i).toLowerCase()}` : testName(i)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Won({ level, run, revise, peeked, onLesson }: { level: Level; run: Run; revise: boolean; peeked: boolean; onLesson: () => void }) {
  const review = useSaved().reviews[level.slug];
  const { blocks, steps } = run.judgement;
  const earned = stars(run.judgement, level.stars);
  const goals = [
    { text: `${blocks} ${blocks === 1 ? "block" : "blocks"}`, limit: level.stars.blocks, ok: blocks <= level.stars.blocks },
    { text: `${steps} steps`, limit: level.stars.steps, ok: steps <= level.stars.steps },
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="mr-auto grid gap-1">
        <p className="flex items-center gap-3 font-pixel text-xl text-mint">{revise ? (peeked ? "Solved again!" : "You remembered!") : "Level done!"} <Stars count={earned} className="size-5" /></p>
        <p className="text-sm text-muted">
          {run.gained > 0 && <strong className="text-amber">+{run.gained} points · </strong>}
          {revise && review ? `Comes back on ${shortDate(review.due)}` : goals.map((g) => (g.ok ? g.text : `${g.text} (star at ${g.limit})`)).join(" · ")}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onLesson} className={`btn ${run.firstWin ? "ring-2 ring-amber" : ""}`}><PixelIcon name="bulb" className="size-4.5 text-amber" /> Remember this</button>
        <NextLink level={level} revise={revise} />
      </div>
    </div>
  );
}

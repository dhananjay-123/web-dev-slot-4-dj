"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { run } from "@/engine/interpreter";
import { row } from "@/engine/worlds/row";
import { Player } from "@/lib/player";
import { rowScene } from "../scene/row";
import { SceneCanvas } from "../scene/SceneCanvas";
import { DEMOS, demoColor } from "./demos";

export function DemoPanel() {
  const [chosen, setChosen] = useState(0);
  const demo = DEMOS[chosen];
  const player = useMemo(() => {
    const result = run(demo.program, row, demo.input);
    return new Player(result.start, result.frames);
  }, [demo]);
  const view = useSyncExternalStore(player.subscribe, player.getView, player.getView);

  useEffect(() => {
    // Nothing moves by itself for people who asked for less motion.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      player.seek(player.getView().total);
      return;
    }
    if (view.playing) return;
    const wait = setTimeout(player.play, view.done ? 2600 : 500);
    return () => clearTimeout(wait);
  }, [player, view.playing, view.done]);

  return (
    <div className="panel min-w-0">
      <div className="panel-head">
        <p className="text-sm tracking-[.14em] text-muted uppercase">The classroom</p>
        <span className="flex gap-1.5" aria-hidden="true">
          <i className="size-2 bg-coral" /><i className="size-2 bg-amber" /><i className="size-2 bg-mint" />
        </span>
      </div>
      <SceneCanvas scene={rowScene} tick={player.tick} moment={player.getMoment} mood={view.done ? "win" : "idle"} described={player.getMoment().after} className="h-64 w-full sm:h-80" />
      <div className="border-t border-line p-3 sm:p-4">
        <div className="grid grid-cols-4 gap-1.5 bg-bg-deep p-1.5" role="group" aria-label="Pick an algorithm to watch">
          {DEMOS.map((d, k) => (
            <button key={d.name} type="button" aria-pressed={k === chosen} onClick={() => setChosen(k)} aria-label={d.name} title={d.name} className={`slot relative grid h-14 place-items-center ${k === chosen ? "slot-active" : ""}`}>
              <span className="absolute top-0.5 left-1.5 text-xs font-bold text-muted">{k + 1}</span>
              <DemoIcon k={k} />
            </button>
          ))}
        </div>
        <p className="mt-3 min-h-13 leading-snug">
          <strong className="mr-2 font-pixel text-lg text-aqua">{demo.name}</strong>
          <span className="text-muted">{demo.line}</span>
        </p>
      </div>
    </div>
  );
}

const BARS = [[3, 5, 2, 6], [2, 6, 4, 5], [4, 4, 6, 4], [6, 5, 3, 2]];

function DemoIcon({ k }: { k: number }) {
  return (
    <svg viewBox="0 0 11 7" className="h-7" shapeRendering="crispEdges" aria-hidden="true">
      {BARS[k].map((h, i) => <rect key={i} x={i * 3} y={7 - h} width="2" height={h} fill={i === 2 ? "#fff6dc" : demoColor(k)} />)}
    </svg>
  );
}

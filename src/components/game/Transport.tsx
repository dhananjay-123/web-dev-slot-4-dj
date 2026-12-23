"use client";

import type { PlayerView } from "@/lib/player";
import { PixelIcon } from "../ui/PixelIcon";

interface Props {
  view: PlayerView;
  ready: boolean;
  hasRun: boolean;
  speed: number;
  onRun: () => void;
  onPause: () => void;
  onStep: () => void;
  onSeek: (index: number) => void;
  onReset: () => void;
  onSpeed: () => void;
}

export function Transport({ view, ready, hasRun, speed, onRun, onPause, onStep, onSeek, onReset, onSpeed }: Props) {
  const fill = view.total ? (view.index / view.total) * 100 : 0;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line bg-moss-light px-2 py-2 sm:px-3">
      {view.playing ? (
        <button type="button" onClick={onPause} className="btn btn-main min-w-26">
          <PixelIcon name="pause" /> Pause
        </button>
      ) : (
        <button type="button" onClick={onRun} disabled={!ready} className="btn btn-main min-w-26">
          <PixelIcon name="play" /> {hasRun && !view.done && view.index > 0 ? "Go on" : "Run"}
        </button>
      )}
      <button type="button" onClick={onStep} disabled={!ready || view.playing || (hasRun && view.done)} aria-label="One step forward" title="One step" className="btn btn-icon">
        <PixelIcon name="next" />
      </button>
      <button type="button" onClick={onReset} disabled={!hasRun} aria-label="Back to the start" title="Back to the start" className="btn btn-icon">
        <PixelIcon name="reset" />
      </button>
      <button type="button" onClick={onSpeed} aria-label={`Speed: ${speed} times. Change speed`} title="Speed" className="btn btn-icon text-lg max-sm:ml-auto">
        {speed}×
      </button>
      {hasRun && view.total > 0 && (
        <input
          type="range"
          min={0}
          max={view.total}
          value={view.index}
          onChange={(e) => onSeek(e.target.valueAsNumber)}
          aria-label="Move through the run"
          aria-valuetext={`Moment ${view.index} of ${view.total}`}
          className="range flex-1 basis-32 max-sm:-my-1.5 max-sm:basis-full short:basis-full"
          style={{ "--fill": `${fill}%` } as React.CSSProperties}
        />
      )}
    </div>
  );
}

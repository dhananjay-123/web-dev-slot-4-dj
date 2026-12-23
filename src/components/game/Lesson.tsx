"use client";

import { useState } from "react";
import type { Level } from "@/levels/types";
import { PixelIcon } from "../ui/PixelIcon";

/** The part to take away from a level, with a quick self-test. */
export function Lesson({ lesson }: { lesson: Level["lesson"] }) {
  return (
    <div className="grid gap-5">
      <p className="text-lg leading-snug font-semibold">{lesson.idea}</p>
      <dl className="grid gap-3">
        <Fact name="Time" color="text-aqua">
          <span className="font-mono text-lg font-bold">{lesson.time}</span>
        </Fact>
        <Fact name="Spot it" color="text-mint">{lesson.spot}</Fact>
        <Fact name="Watch out" color="text-danger">{lesson.trap}</Fact>
      </dl>
      <section>
        <h3 className="mb-3 font-pixel text-lg text-amber">Quick check</h3>
        <div className="grid gap-5">
          {lesson.quiz.map((q) => <Question key={q.q} {...q} />)}
        </div>
      </section>
    </div>
  );
}

function Fact({ name, color, children }: { name: string; color: string; children: React.ReactNode }) {
  return (
    <div className="slot grid gap-x-4 gap-y-1 p-3 sm:grid-cols-[6rem_1fr]">
      <dt className={`font-semibold ${color}`}>{name}</dt>
      <dd className="leading-snug">{children}</dd>
    </div>
  );
}

function Question({ q, options, answer, why }: Level["lesson"]["quiz"][number]) {
  const [chosen, setChosen] = useState<number | null>(null);
  const answered = chosen !== null;
  return (
    <fieldset>
      <legend className="mb-2 leading-snug">{q}</legend>
      <div className="grid gap-2">
        {options.map((o, i) => (
          <button
            key={o}
            type="button"
            disabled={answered}
            onClick={() => setChosen(i)}
            className={`slot flex min-h-11 items-center justify-between gap-3 px-3 py-2 text-left enabled:hover:bg-moss-light ${answered && i === answer ? "border-mint! bg-mint/15" : ""} ${chosen === i && i !== answer ? "border-danger! bg-danger/15" : ""}`}
          >
            {o}
            {answered && i === answer && <PixelIcon name="check" className="size-4 text-mint" />}
            {chosen === i && i !== answer && <PixelIcon name="cross" className="size-4 text-danger" />}
          </button>
        ))}
      </div>
      <p role="status" className="mt-2 text-muted">
        {answered && <><strong className={chosen === answer ? "text-mint" : "text-danger"}>{chosen === answer ? "Right." : "Not quite."}</strong> {why}</>}
      </p>
    </fieldset>
  );
}

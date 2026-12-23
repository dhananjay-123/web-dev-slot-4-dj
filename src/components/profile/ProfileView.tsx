import type { ReactNode } from "react";
import type { LevelSummary } from "@/levels/types";
import { badges, calendar, type Days, shortDate, streak, summarize, title } from "@/lib/stats";
import { HeroAvatar } from "../ui/HeroAvatar";
import { PixelIcon } from "../ui/PixelIcon";

const WEEKS = 34;
const SHADES = ["bg-slot/60", "bg-[#2f6b4b]", "bg-[#43945f]", "bg-[#62bd84]", "bg-mint"];
const LEVEL_NAMES = { easy: "Easy", medium: "Medium", hard: "Hard" } as const;
const LEVEL_COLORS = { easy: "bg-mint", medium: "bg-amber", hard: "bg-danger" } as const;

export interface ProfileData {
  name: string;
  hero: number;
  subtitle: ReactNode;
  place: number | null;
  stars: Readonly<Record<string, number>>;
  days: Days;
}

/** The part of a profile that everyone may see. */
export function ProfileView({ data, levels, today, children }: { data: ProfileData; levels: LevelSummary[]; today: string; children?: ReactNode }) {
  const solves = Object.entries(data.stars).map(([slug, stars]) => ({ slug, stars }));
  const sum = summarize(solves, levels);
  const days = streak(data.days, today);
  const rank = title(sum.points);
  const earned = badges(sum, days.best, levels, solves);

  return (
    <div className="grid gap-6">
      <section className="panel flex flex-wrap items-center gap-5 p-4 sm:p-6">
        <HeroAvatar hero={data.hero} className="size-20" />
        <div className="min-w-0 flex-1 basis-56">
          <h1 className="font-pixel text-3xl break-words sm:text-4xl">{data.name}</h1>
          <p className="mt-1 text-lg text-amber">{rank.name}</p>
          <div className="mt-1 text-muted">{data.subtitle}</div>
        </div>
        {rank.next && (
          <div className="w-full sm:w-64">
            <p className="mb-2 flex justify-between gap-3 text-sm text-muted"><span>Next: {rank.next.name}</span><span>{sum.points} / {rank.next.at}</span></p>
            <Meter value={sum.points / rank.next.at} color="bg-amber" label={`${sum.points} of ${rank.next.at} points to ${rank.next.name}`} />
          </div>
        )}
      </section>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Points" value={sum.points} note={data.place ? `Rank ${data.place}` : "10 to 30 per star"} />
        <Tile label="Levels solved" value={sum.solved} note={`of ${levels.length}`} />
        <Tile label="Stars" value={sum.stars} note={`of ${levels.length * 3}`} />
        <Tile label="Day streak" value={days.now} note={`Best ${days.best}`} />
      </dl>

      {children}

      <div className="grid gap-6 lg:grid-cols-[1.7fr_1fr]">
        <Activity days={data.days} today={today} />
        <section aria-labelledby="difficulty" className="panel p-4 sm:p-5">
          <h2 id="difficulty" className="mb-4 font-pixel text-2xl">Solved by difficulty</h2>
          <ul className="grid gap-4">
            {(["easy", "medium", "hard"] as const).map((d) => {
              const { solved, total } = sum.byDifficulty[d];
              return (
                <li key={d}>
                  <p className="mb-1.5 flex justify-between"><span>{LEVEL_NAMES[d]}</span><span className="text-muted">{solved} / {total}</span></p>
                  <Meter value={total ? solved / total : 0} color={LEVEL_COLORS[d]} label={`${solved} of ${total} ${d} levels`} />
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section aria-labelledby="badges" className="panel p-4 sm:p-5">
        <h2 id="badges" className="mb-4 font-pixel text-2xl">Badges <span className="ml-1 font-sans text-base text-muted">{earned.filter((b) => b.earned).length} of {earned.length}</span></h2>
        <ul className="grid grid-cols-1 gap-3 xs:grid-cols-2 lg:grid-cols-4">
          {earned.map((b) => (
            <li key={b.name} className={`slot flex items-center gap-3 p-3 ${b.earned ? "slot-active" : ""}`}>
              <PixelIcon name={b.earned ? "trophy" : "lock"} className={`size-7 ${b.earned ? "text-amber" : "text-muted/60"}`} />
              <div className="min-w-0 leading-snug">
                <p className="font-semibold">{b.name}<span className="sr-only">{b.earned ? ", earned" : ", not earned yet"}</span></p>
                <p className="text-sm text-muted">{b.how}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <div className="panel flex flex-col p-4">
      <dt className="text-muted">{label}</dt>
      <dd className="mt-1 text-4xl font-extrabold">{value.toLocaleString("en-IN")}</dd>
      <dd className="mt-1 text-sm text-muted">{note}</dd>
    </div>
  );
}

function Meter({ value, color, label }: { value: number; color: string; label: string }) {
  return (
    <div role="img" aria-label={label} className="h-3 border border-bg-deep bg-slot/60">
      <div className={`h-full ${color}`} style={{ width: `${Math.min(100, value * 100)}%` }} />
    </div>
  );
}

function Activity({ days, today }: { days: Days; today: string }) {
  const weeks = calendar(days, today, WEEKS);
  const shown = weeks.flat();
  const total = shown.reduce((n, d) => n + d.count, 0);
  const active = shown.filter((d) => d.count).length;
  const summary = `${total} ${total === 1 ? "run" : "runs"} on ${active} ${active === 1 ? "day" : "days"} in the last ${WEEKS} weeks`;
  return (
    <section aria-labelledby="activity" className="panel min-w-0 p-4 sm:p-5">
      <h2 id="activity" className="font-pixel text-2xl">Activity</h2>
      <p className="mb-4 text-muted">{summary}</p>
      {/* On small screens the older weeks are cut off on the left, so today is always visible. */}
      <div className="flex justify-end overflow-hidden" role="img" aria-label={summary}>
        {weeks.map((week) => (
          <div key={week[0].date} className="grid shrink-0 auto-rows-max content-start">
            {week.map((d) => (
              <span key={d.date} title={`${shortDate(d.date)}: ${d.count} ${d.count === 1 ? "run" : "runs"}`} className="group p-px">
                <span className={`block size-4 group-hover:outline-2 group-hover:-outline-offset-1 group-hover:outline-text ${SHADES[d.level]}`} />
              </span>
            ))}
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between gap-4 text-sm text-muted">
        <span>Today is the last square</span>
        <span className="flex items-center gap-1" aria-hidden="true">Less {SHADES.map((s) => <i key={s} className={`size-3 ${s}`} />)} More</span>
      </div>
    </section>
  );
}

import { shortDate } from "@/lib/stats";

/** Players per day. One series, so the title names it and there is no legend. */
export function DailyPlayers({ days }: { days: { day: string; players: number }[] }) {
  const max = Math.max(1, ...days.map((d) => d.players));
  const peak = days.findLastIndex((d) => d.players === max);
  return (
    <section aria-labelledby="daily" className="panel p-4 sm:p-5">
      <h2 id="daily" className="font-pixel text-2xl">Players per day</h2>
      <p className="text-muted">Last 14 days</p>
      <ul className="mt-4 flex h-44 items-end gap-0.5 border-b border-line">
        {days.map((d, i) => (
          <li key={d.day} tabIndex={0} aria-label={`${shortDate(d.day)}: ${d.players}`} className="group relative flex h-full flex-1 flex-col items-center justify-end outline-offset-0">
            <span className={`mb-1 text-sm font-bold ${i === peak && d.players ? "" : "invisible group-hover:visible group-focus:visible"}`}>{d.players}</span>
            <span className="w-full max-w-6 rounded-t bg-mint group-hover:bg-text" style={{ height: `${(d.players / max) * 80}%` }} />
          </li>
        ))}
      </ul>
      <p className="mt-2 flex justify-between text-sm text-muted"><span>{shortDate(days[0].day)}</span><span>{shortDate(days[days.length - 1].day)}</span></p>
      <details className="mt-2 text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center text-mint">Show as a table</summary>
        <table className="w-full"><tbody>{days.map((d) => <tr key={d.day}><th scope="row" className="py-1 text-left font-normal text-muted">{shortDate(d.day)}</th><td className="text-right tabular-nums">{d.players}</td></tr>)}</tbody></table>
      </details>
    </section>
  );
}

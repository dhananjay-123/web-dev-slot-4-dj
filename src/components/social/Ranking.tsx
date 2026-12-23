import Link from "next/link";
import { HeroAvatar } from "../ui/HeroAvatar";

export interface RankingRow {
  place: number;
  username: string;
  hero: number;
  /** One value for each column. */
  values: (string | number)[];
}

const MEDALS = ["bg-amber text-bg-deep", "bg-[#cdd5d9] text-bg-deep", "bg-[#e0915f] text-bg-deep"];

/** The last column is the one that decides. The others are hidden on phones. */
export function Ranking({ caption, columns, rows, empty }: { caption: string; columns: string[]; rows: RankingRow[] | null; empty: string }) {
  if (!rows?.length) return <p className="slot p-6 text-center text-muted">{rows ? empty : "Rankings open together with accounts. Your points are already being saved on this device."}</p>;
  const small = (i: number) => (i < columns.length - 1 ? "max-sm:hidden" : "");
  return (
    <div className="panel">
      <table className="w-full text-left">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-moss-light text-sm text-muted">
          <tr>
            <th scope="col" className="w-16 px-3 py-2.5 font-semibold">Rank</th>
            <th scope="col" className="px-2 py-2.5 font-semibold">Player</th>
            {columns.map((c, i) => <th key={c} scope="col" className={`px-3 py-2.5 text-right font-semibold ${small(i)}`}>{c}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-line/50">
          {rows.map((r) => (
            <tr key={r.username} className="relative hover:bg-moss-light">
              <td className="px-3 py-2"><span className={`grid h-7 min-w-7 w-fit place-items-center px-1 font-bold ${MEDALS[r.place - 1] ?? "text-muted"}`}>{r.place}</span></td>
              <td className="px-2 py-2">
                {/* The link covers the whole row. */}
                <Link href={`/u/${r.username}`} prefetch={false} className="flex min-h-10 items-center gap-3 font-semibold after:absolute after:inset-0">
                  <HeroAvatar hero={r.hero} /> <span className="break-all">{r.username}</span>
                </Link>
              </td>
              {r.values.map((v, i) => <td key={i} className={`px-3 py-2 text-right tabular-nums ${small(i)} ${i === r.values.length - 1 ? "text-lg font-bold" : "text-muted"}`}>{typeof v === "number" ? v.toLocaleString("en-IN") : v}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

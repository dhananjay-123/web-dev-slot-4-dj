"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import type { LevelSummary } from "@/levels/types";
import { accountsOpen, HEROES, type Me } from "@/lib/platform";
import { reloadMe, useMe } from "@/lib/remote";
import { isDue, strength, STRENGTHS } from "@/lib/review";
import { shortDate } from "@/lib/stats";
import { useSaved, useToday } from "@/lib/useSaved";
import { DueCard } from "../site/DueCard";
import { HeroAvatar } from "../ui/HeroAvatar";
import { Loader } from "../ui/Loader";
import { PixelIcon } from "../ui/PixelIcon";
import { Stars } from "../ui/Stars";
import { saveProfile } from "./actions";
import { ProfileView } from "./ProfileView";

export function MyProfile({ levels }: { levels: LevelSummary[] }) {
  const saved = useSaved();
  const today = useToday();
  const me = useMe();
  if (!today || me === undefined) return <Loader text="Opening your profile…" />;

  // This browser and the account may each know something the other doesn't.
  const stars: Record<string, number> = { ...me?.stars };
  for (const [slug, n] of Object.entries(saved.stars)) stars[slug] = Math.max(n, stars[slug] ?? 0);

  const days: Record<string, number> = { ...me?.days };
  for (const [day, n] of Object.entries(saved.days)) days[day] = Math.max(n, days[day] ?? 0);

  return (
    <div className="grid gap-6">
      <Suspense><Problem /></Suspense>
      <ProfileView
        levels={levels}
        today={today}
        data={{
          name: me?.username ?? "Your profile",
          hero: me?.hero ?? 0,
          place: me?.place ?? null,
          stars,
          days,
          subtitle: me ? <Link href={`/u/${me.username}`} className="text-mint underline underline-offset-4">See your public profile</Link> : "Saved on this device",
        }}
      >
        <DueCard levels={levels} />
        <Memory levels={levels} today={today} />
      </ProfileView>
      <Recent levels={levels} />
      <Account key={me?.id} me={me} />
    </div>
  );
}

function Problem() {
  return useSearchParams().get("problem") === "sign-in" ? (
    <p role="alert" className="border border-danger bg-danger/10 p-4">Signing in didn’t work. Please try again. Your progress on this device is safe.</p>
  ) : null;
}

/** How firmly each idea sits, weakest first. */
function Memory({ levels, today }: { levels: LevelSummary[]; today: string }) {
  const { reviews } = useSaved();
  const known = levels
    .filter((l) => reviews[l.slug])
    .map((l) => ({ ...l, review: reviews[l.slug], strength: strength(reviews[l.slug], today) }))
    .sort((a, b) => a.review.due.localeCompare(b.review.due));
  if (!known.length) return null;
  return (
    <section aria-labelledby="memory" className="panel p-4 sm:p-5">
      <h2 id="memory" className="font-pixel text-2xl">What you remember</h2>
      <p className="mb-4 text-muted">Each time you rebuild a level from memory, its idea sits firmer and comes back later.</p>
      <ul className="grid gap-2">
        {known.map((l) => (
          <li key={l.slug}>
            <Link href={`/revise/${l.slug}`} className="slot flex min-h-14 flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2 hover:bg-moss-light">
              <span className="min-w-0 flex-1 basis-40 leading-tight"><span className="block font-semibold">{l.concept}</span><span className="text-sm text-muted">{l.title}</span></span>
              <span className="flex items-center gap-1" role="img" aria-label={`Memory: ${STRENGTHS[l.strength]}`}>
                {[1, 2, 3, 4].map((n) => <i key={n} className={`h-4 w-5 ${n <= l.strength ? "bg-mint" : "bg-slot"}`} />)}
              </span>
              <span className="w-24 text-sm text-muted">{STRENGTHS[l.strength]}</span>
              <span className={`w-20 text-right text-sm ${isDue(l.review, today) ? "font-semibold text-amber" : "text-muted"}`}>{isDue(l.review, today) ? "Due now" : shortDate(l.review.due)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Recent({ levels }: { levels: LevelSummary[] }) {
  const { recent } = useSaved();
  const names = new Map(levels.map((l) => [l.slug, l.title]));
  if (!recent.length) return null;
  return (
    <section aria-labelledby="recent" className="panel p-4 sm:p-5">
      <h2 id="recent" className="mb-4 font-pixel text-2xl">Recent runs</h2>
      <ul className="divide-y divide-line/60">
        {recent.slice(0, 8).map((r) => (
          <li key={r.at} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
            <PixelIcon name={r.passed ? "check" : "cross"} className={`size-4 ${r.passed ? "text-mint" : "text-danger"}`} />
            <span className="min-w-0 flex-1 font-semibold">{names.get(r.slug) ?? r.slug}<span className="sr-only">{r.passed ? ", solved" : ", not solved"}</span></span>
            <span className="text-sm text-muted max-sm:order-last max-sm:w-full max-sm:pl-8">{r.blocks} {r.blocks === 1 ? "block" : "blocks"} · {r.steps} steps · {new Date(r.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
            {r.passed && <Stars count={r.stars} className="size-3.5" />}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Account({ me }: { me: Me | null }) {
  const [hero, setHero] = useState(me?.hero ?? 0);
  const [name, setName] = useState(me?.username ?? "");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  if (!accountsOpen) return <p className="text-muted">Accounts and rankings open soon. Until then your progress stays in this browser.</p>;
  if (!me) {
    return (
      <section className="panel flex flex-wrap items-center gap-4 p-4 sm:p-5">
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="font-pixel text-2xl">Join the ranking</h2>
          <p className="mt-1 leading-snug text-muted">Sign in with GitHub to enter rankings and events and get a public profile. It shows your GitHub name, results and active days. You can change the name.</p>
        </div>
        {/* A plain link: this leaves the site. */}
        <a href="/auth/sign-in" className="btn btn-main">Sign in with GitHub</a>
      </section>
    );
  }
  return (
    <section aria-labelledby="account" className="panel p-4 sm:p-5">
      <h2 id="account" className="mb-4 font-pixel text-2xl">Account</h2>
      <form action={async (form) => {
        const answer = await saveProfile(form);
        if (answer.ok) await reloadMe();
        setMessage(answer);
      }} className="grid gap-5">
        <div className="grid max-w-sm gap-1.5">
          <label htmlFor="name" className="font-semibold">Name</label>
          <input id="name" name="username" value={name} onChange={(e) => setName(e.target.value)} required minLength={3} maxLength={20} pattern="[a-z0-9][a-z0-9\-]{1,18}[a-z0-9]" autoCapitalize="none" className="field" aria-describedby="name-help" />
          <span id="name-help" className="text-sm text-muted">3 to 20 lowercase letters, numbers or dashes.</span>
        </div>
        <fieldset>
          <legend className="mb-2 font-semibold">Hero</legend>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: HEROES }, (_, i) => (
              <label key={i} className={`slot cursor-pointer p-1 has-focus-visible:outline-3 has-focus-visible:outline-amber ${hero === i ? "slot-active" : ""}`}>
                <input type="radio" name="hero" value={i} checked={hero === i} onChange={() => setHero(i)} className="sr-only" aria-label={`Hero ${i + 1}`} />
                <HeroAvatar hero={i} className="size-11" />
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn btn-main">Save changes</button>
          <p role="status" className={message?.ok ? "text-mint" : "text-danger"}>{message?.text}</p>
        </div>
      </form>
      <form action="/auth/sign-out" method="post" className="mt-6 border-t border-line pt-4">
        <button type="submit" className="btn btn-quiet px-0">Sign out</button>
      </form>
    </section>
  );
}

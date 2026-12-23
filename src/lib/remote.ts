"use client";

import { useSyncExternalStore } from "react";
import type { Program } from "@/engine/ast";
import { accountsOpen, type Me, type News } from "./platform";
import { getSaved, markSent, setOwner } from "./progress";

const RETRIES = [5_000, 20_000, 60_000];

/** `undefined` while loading. */
function remote<T>(url: string, fallback: T, arrived?: (value: T) => void) {
  let value: T | undefined;
  let started = false;
  const listeners = new Set<() => void>();
  const set = (next: T) => {
    value = next;
    listeners.forEach((l) => l());
  };
  const load = async (retries = RETRIES) => {
    try {
      const answer = await fetch(url);
      if (!answer.ok) throw new Error(`${url} answered ${answer.status}`);
      const next = (await answer.json()) as T;
      arrived?.(next);
      set(next);
    } catch {
      // No answer is not the same as "signed out", so keep what we know and ask again.
      if (value === undefined) set(fallback);
      if (retries.length) setTimeout(() => void load(retries.slice(1)), retries[0]);
    }
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    if (!started) {
      started = true;
      if (accountsOpen) void load();
      else queueMicrotask(() => set(fallback));
    }
    return () => void listeners.delete(listener);
  };
  return { get: () => value, set, load, use: () => useSyncExternalStore(subscribe, () => value, () => undefined) };
}

const me = remote<Me | null>("/api/me", null, (m) => setOwner(m?.id ?? null));
const news = remote<News>("/api/news", { announcements: [], events: [] });

/** The signed-in player, or null for guests. */
export const useMe = me.use;
export const useNews = news.use;
export const reloadMe = () => me.load();

const plain = (p: Program): Program => JSON.parse(JSON.stringify(p, (k, v) => (k === "id" ? undefined : v)));

const AT_ONCE = 5;
let sending: Promise<void> = Promise.resolve();

/** Sends waiting wins to the player's account. What fails stays on the list for the next win or visit. */
export function sendWins() {
  if (!accountsOpen) return;
  sending = sending.then(async () => {
    if (!me.get()) return;
    const { programs, unsent } = getSaved();
    const slugs = unsent.filter((s) => programs[s]);
    for (let i = 0; i < slugs.length; i += AT_ONCE) {
      const sent = Object.fromEntries(slugs.slice(i, i + AT_ONCE).map((s) => [s, programs[s]]));
      const solutions = Object.entries(sent).map(([slug, program]) => ({ slug, program: plain(program) }));
      try {
        const answer = await fetch("/api/solves", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ solutions }) });
        // Sending a refused request again wouldn't help.
        if (!answer.ok && answer.status !== 400 && answer.status !== 413) return;
      } catch {
        return;
      }
      markSent(sent);
    }
    if (slugs.length) await me.load();
  });
}

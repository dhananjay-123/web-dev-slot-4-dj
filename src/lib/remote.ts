"use client";

import { useSyncExternalStore } from "react";
import type { Program } from "@/engine/ast";
import { accountsOpen, type Me, type News } from "./platform";
import { getSaved } from "./progress";

/** `undefined` while loading. */
function remote<T>(url: string, fallback: T) {
  let value: T | undefined;
  let started = false;
  const listeners = new Set<() => void>();
  const set = (next: T) => {
    value = next;
    listeners.forEach((l) => l());
  };
  const load = async () => {
    try {
      const answer = await fetch(url);
      set(answer.ok ? ((await answer.json()) as T) : fallback);
    } catch {
      set(fallback);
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

const me = remote<Me | null>("/api/me", null);
const news = remote<News>("/api/news", { announcements: [], events: [] });

/** The signed-in player, or null for guests. */
export const useMe = me.use;
export const useNews = news.use;
export const reloadMe = me.load;

const plain = (p: Program): Program => JSON.parse(JSON.stringify(p, (k, v) => (k === "id" ? undefined : v)));

let sending: Promise<void> = Promise.resolve();

/** Sends winning programs to the player's account. Quietly does nothing for guests. */
export function sendSolutions(slugs: string[]) {
  if (!accountsOpen) return;
  sending = sending.then(async () => {
    if (!me.get()) return;
    const { programs } = getSaved();
    const solutions = slugs.filter((s) => programs[s]).map((slug) => ({ slug, program: plain(programs[slug]) }));
    for (let i = 0; i < solutions.length; i += 10) {
      try {
        await fetch("/api/solves", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ solutions: solutions.slice(i, i + 10) }) });
      } catch {
        return; // Offline. It is tried again on the next visit.
      }
    }
    if (solutions.length) await me.load();
  });
}

/** Sends everything this browser knows better than the account does. */
export function catchUp(player: Me) {
  const { stars } = getSaved();
  sendSolutions(Object.keys(stars).filter((slug) => stars[slug] > (player.stars[slug] ?? 0)));
}

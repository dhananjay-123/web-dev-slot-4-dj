"use client";

import { useSyncExternalStore } from "react";
import { useNews } from "./remote";

const KEY = "algoblocks:v1:news-seen";
const listeners = new Set<() => void>();
let seen: number | null = null;

function get(): number {
  if (seen === null) {
    try {
      seen = Number(localStorage.getItem(KEY)) || 0;
    } catch {
      seen = 0;
    }
  }
  return seen;
}

export function markNewsSeen() {
  seen = Date.now();
  try {
    localStorage.setItem(KEY, String(seen));
  } catch {
    // The dot just comes back next time.
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** Announcements published since the news page was last open. */
export function useUnread(): number {
  const since = useSyncExternalStore(subscribe, get, () => Infinity);
  const news = useNews();
  return news?.announcements.filter((a) => Date.parse(a.publish_at) > since).length ?? 0;
}

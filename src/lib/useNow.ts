"use client";

import { useSyncExternalStore } from "react";

const EVERY = 30_000;
const round = () => Math.floor(Date.now() / EVERY) * EVERY;

function subscribe(listener: () => void) {
  const timer = setInterval(listener, EVERY);
  return () => clearInterval(timer);
}

/** The time, twice a minute. 0 while the page is being prepared. */
export const useNow = () => useSyncExternalStore(subscribe, round, () => 0);

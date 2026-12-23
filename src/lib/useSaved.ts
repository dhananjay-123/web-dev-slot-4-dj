"use client";

import { useSyncExternalStore } from "react";
import { getSaved, getServerSaved, subscribeSaved } from "./progress";
import { dayKey } from "./stats";

export const useSaved = () => useSyncExternalStore(subscribeSaved, getSaved, getServerSaved);

const never = () => () => {};

/** Today's date in the browser, and null while the page is being prepared. */
export const useToday = () => useSyncExternalStore<string | null>(never, () => dayKey(new Date()), () => null);

import { campus } from "./campus";
import { canteen } from "./canteen";
import { row } from "./row";

/** Every world a level can use. Add new ones here. */
export const worlds = { row, canteen, campus } as const;

export type WorldId = keyof typeof worlds;

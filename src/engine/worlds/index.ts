import { campus } from "./campus";
import { canteen } from "./canteen";
import { city } from "./city";
import { row } from "./row";

/** Every world a level can use. Add new ones here. */
export const worlds = { row, canteen, campus, city } as const;

export type WorldId = keyof typeof worlds;

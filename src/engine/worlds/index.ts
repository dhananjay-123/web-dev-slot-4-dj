import { row } from "./row";

/** Every world a level can use. Add new ones here. */
export const worlds = { row } as const;

export type WorldId = keyof typeof worlds;

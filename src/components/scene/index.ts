import type { WorldId } from "@/engine/worlds";
import { campusScene } from "./campus";
import { canteenScene } from "./canteen";
import { cityScene } from "./city";
import { rowScene } from "./row";
import type { Scene } from "./types";

/** One scene for each world. TypeScript complains here if one is missing. A world's states only ever reach its own scene. */
export const scenes: Record<WorldId, Scene<unknown>> = { row: rowScene, canteen: canteenScene, campus: campusScene, city: cityScene };

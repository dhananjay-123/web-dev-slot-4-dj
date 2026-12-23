import type { WorldId } from "@/engine/worlds";
import { rowScene } from "./row";

/** One scene for each world. TypeScript complains here if one is missing. */
export const scenes = { row: rowScene } satisfies Record<WorldId, unknown>;

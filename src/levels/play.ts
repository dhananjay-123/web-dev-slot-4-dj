import type { Program } from "@/engine/ast";
import { judge } from "@/engine/judge";
import type { World } from "@/engine/world";
import { type WorldId, worlds } from "@/engine/worlds";
import type { LevelFile } from "./schema";

/**
 * The only places that connect a level to its world. The level format makes
 * sure that input and goal belong to that world, so here they can be unknown.
 */
type AnyWorld = World<unknown, unknown, unknown>;
export const worldOf = (id: WorldId): AnyWorld => worlds[id];

export const judgeLevel = (level: Pick<LevelFile, "world" | "goal" | "tests">, program: Program) =>
  judge(program, worldOf(level.world), level.goal, level.tests);

export const startState = (level: Pick<LevelFile, "world" | "tests">, test = 0) => worldOf(level.world).create(level.tests[test].input);

import type { Program } from "@/engine/ast";
import { judge } from "@/engine/judge";
import { worlds } from "@/engine/worlds";
import type { Level } from "./types";

/** The only places that connect a level to its world. */
export const judgeLevel = (level: Level, program: Program) =>
  judge(program, worlds[level.world], level.goal, level.tests);

export const startState = (level: Level, test = 0) => worlds[level.world].create(level.tests[test].input);

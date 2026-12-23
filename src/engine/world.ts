export type Value = number | boolean;

/** Thrown by a world when the player asks for something impossible. */
export class WorldError extends Error {
  constructor(
    message: string,
    /** Places in the scene to point at, if any. */
    readonly focus: number[] = [],
  ) {
    super(message);
    this.name = "WorldError";
  }
}

/** What an operation did. States are never mutated: return a new one. */
export interface OpResult<S> {
  state: S;
  value?: Value;
  /** Places the scene should highlight. */
  focus?: number[];
}

/**
 * One operation a world offers. This single definition drives the block, the
 * interpreter and the code export.
 */
export interface WorldOp<S> {
  name: string;
  /** Block text. %1, %2… are the argument slots. */
  label: string;
  tooltip: string;
  /** `action` changes the world, `number` and `boolean` answer a question. */
  kind: "action" | "number" | "boolean";
  /** Default values for the argument slots. All arguments are numbers. */
  args: { name: string; default: number }[];
  /** Free questions (like "how many students") don't add a step. */
  silent?: boolean;
  run(state: S, args: number[]): OpResult<S>;
}

export interface GoalResult {
  ok: boolean;
  /** Shown to the player when the goal is not met. */
  message?: string;
  focus?: number[];
}

/**
 * A world is a place where levels happen: what exists, what blocks can do
 * there, and what "solved" can mean. `Input` and `Goal` come from level files.
 */
export interface World<Input, S, Goal> {
  id: string;
  ops: WorldOp<S>[];
  create(input: Input): S;
  check(goal: Goal, start: S, end: S): GoalResult;
}

import { countBlocks, type Program } from "./ast";
import { type RunError, type RunLimits, type RunResult, run } from "./interpreter";
import type { World } from "./world";

export interface TestCase<Input> {
  input: Input;
  /** Most actions (such as swaps) allowed. */
  maxActions?: number;
  /** Most looks (such as comparing two seats) allowed. Rules out slow algorithms. */
  maxLooks?: number;
}

export interface Verdict<S> {
  passed: boolean;
  run: RunResult<S>;
  message?: string;
  focus: number[];
  blockId?: string;
  reason?: RunError["reason"] | "goal" | "actions" | "looks";
}

export interface Judgement<S> {
  passed: boolean;
  verdicts: Verdict<S>[];
  /** Index of the first failed test, or -1. */
  firstFailure: number;
  blocks: number;
  steps: number;
}

export function judgeOne<Input, S, Goal>(
  program: Program,
  world: World<Input, S, Goal>,
  goal: Goal,
  test: TestCase<Input>,
  limits?: RunLimits,
): Verdict<S> {
  const result = run(program, world, test.input, limits);
  if (result.error) {
    const { message, focus, blockId, reason } = result.error;
    return { passed: false, run: result, message, focus, blockId, reason };
  }
  const goalResult = world.check(goal, result.start, result.end);
  if (!goalResult.ok) {
    return { passed: false, run: result, message: goalResult.message, focus: goalResult.focus ?? [], reason: "goal" };
  }
  if (test.maxActions !== undefined && result.actions > test.maxActions) {
    return {
      passed: false,
      run: result,
      message: `Right result, but it took ${result.actions} moves. The limit is ${test.maxActions}.`,
      focus: [],
      reason: "actions",
    };
  }
  const looks = result.steps - result.actions;
  if (test.maxLooks !== undefined && looks > test.maxLooks) {
    return {
      passed: false,
      run: result,
      message: `Right result, but too slow: you looked ${looks} times. The limit is ${test.maxLooks}.`,
      focus: [],
      reason: "looks",
    };
  }
  return { passed: true, run: result, focus: [] };
}

/** Runs a program on every test of a level. */
export function judge<Input, S, Goal>(
  program: Program,
  world: World<Input, S, Goal>,
  goal: Goal,
  tests: TestCase<Input>[],
  limits?: RunLimits,
): Judgement<S> {
  const verdicts = tests.map((t) => judgeOne(program, world, goal, t, limits));
  const firstFailure = verdicts.findIndex((v) => !v.passed);
  return {
    passed: firstFailure < 0,
    verdicts,
    firstFailure,
    blocks: countBlocks(program),
    steps: verdicts.reduce((sum, v) => sum + v.run.steps, 0),
  };
}

export interface StarRules {
  /** Most blocks allowed for the second star. */
  blocks: number;
  /** Most steps over all tests for the third star. */
  steps: number;
}

export function stars(j: Pick<Judgement<unknown>, "passed" | "blocks" | "steps">, rules: StarRules): number {
  if (!j.passed) return 0;
  return 1 + Number(j.blocks <= rules.blocks) + Number(j.steps <= rules.steps);
}

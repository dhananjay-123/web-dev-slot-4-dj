import { z } from "zod";
import type { Expr, Stmt } from "@/engine/ast";
import { ARITHMETIC_OPS, COMPARE_OPS, LOGIC_OPS } from "@/engine/ast";

/**
 * The level file format. Only used by the build and the tests, so zod is never
 * sent to players.
 */
const name = z.string().regex(/^[a-z][a-z_]{0,11}$/, "use a short lowercase name");

const expr: z.ZodType<Expr> = z.lazy(() =>
  z.union([
    z.number().int(),
    z.strictObject({ var: name }),
    z.strictObject({ op: z.enum([...ARITHMETIC_OPS, ...COMPARE_OPS, ...LOGIC_OPS]), a: expr, b: expr }),
    z.strictObject({ not: expr }),
    z.strictObject({ call: z.string(), args: z.array(expr).optional() }),
    z.strictObject({ hole: z.literal(true) }),
  ]),
);

const stmt: z.ZodType<Stmt> = z.lazy(() =>
  z.discriminatedUnion("do", [
    z.strictObject({ do: z.literal("repeat"), times: expr, body: z.array(stmt) }),
    z.strictObject({ do: z.literal("count"), var: name, from: expr, to: expr, body: z.array(stmt) }),
    z.strictObject({ do: z.literal("while"), cond: expr, body: z.array(stmt) }),
    z.strictObject({ do: z.literal("if"), cond: expr, then: z.array(stmt), else: z.array(stmt).optional() }),
    z.strictObject({ do: z.literal("set"), var: name, value: expr }),
    z.strictObject({ do: z.literal("change"), var: name, by: expr }),
    z.strictObject({ do: z.literal("call"), call: z.string(), args: z.array(expr).optional() }),
  ]),
);

/** A whole program, as sent by a player. */
export const programSchema = z.array(stmt).min(1).max(60);

export const LOGIC_BLOCKS = [
  "repeat", "count", "while", "if", "if_else", "set", "change", "var", "compare", "math", "logic", "not",
] as const;

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;

/** What to remember, shown after winning and when revising. */
const lesson = z.strictObject({
  idea: z.string().min(10).max(200),
  /** Time complexity, such as "O(n)". */
  time: z.string().regex(/^O\(.+\)$/),
  /** How to recognize a problem that needs this. */
  spot: z.string().min(10).max(200),
  /** The classic mistake. */
  trap: z.string().min(10).max(200),
  quiz: z
    .array(
      z
        .strictObject({
          q: z.string().min(5).max(140),
          options: z.array(z.string().min(1).max(80)).min(2).max(4),
          /** Index of the right option. */
          answer: z.number().int().min(0),
          why: z.string().min(5).max(160),
        })
        .refine((x) => x.answer < x.options.length, "answer must be one of the options"),
    )
    .min(2)
    .max(4),
});

const common = {
  title: z.string().min(3).max(28),
  /** The idea being taught, such as "Loops". */
  concept: z.string().min(2).max(24),
  difficulty: z.enum(DIFFICULTIES),
  /** One or two sentences that set the scene. */
  story: z.string().min(10).max(200),
  /** What to do, in one line. Always visible while playing. */
  task: z.string().min(5).max(90),
  hints: z.array(z.string().min(5).max(200)).min(1).max(4),
  lesson,
  /** General blocks in the toolbox. */
  blocks: z.array(z.enum(LOGIC_BLOCKS)),
  /** World blocks in the toolbox. */
  ops: z.array(z.string()).min(1),
  vars: z.array(name).max(6).default([]),
  /** What the player starts with. */
  starter: z.array(stmt).default([]),
  /** A correct answer. Tests run it; it is never sent to players. */
  solution: z.array(stmt).min(1),
  stars: z.strictObject({ blocks: z.number().int().positive(), steps: z.number().int().positive() }),
};

/** The first test is the one on screen. The rest are the secret ones. */
const testsOf = <T extends z.ZodType>(input: T) =>
  z.array(z.strictObject({ input, maxActions: z.number().int().positive().optional(), maxLooks: z.number().int().positive().optional() })).min(2).max(6);

const rowLevel = z.strictObject({
  ...common,
  world: z.literal("row"),
  goal: z.discriminatedUnion("type", [
    z.strictObject({ type: z.literal("sorted") }),
    z.strictObject({ type: z.literal("reversed") }),
    z.strictObject({ type: z.literal("biggest-last") }),
    z.strictObject({ type: z.literal("picked"), what: z.enum(["biggest", "target", "balance"]) }),
    z.strictObject({ type: z.literal("pair") }),
    z.strictObject({ type: z.literal("answer"), what: z.enum(["sum", "best-three"]) }),
    z.strictObject({ type: z.literal("notes"), what: z.enum(["running-total", "counts", "coverage"]) }),
    z.strictObject({ type: z.literal("ranges") }),
  ]),
  tests: testsOf(
    z
      .strictObject({
        values: z.array(z.number().int().min(1).max(99)).min(2).max(9),
        hidden: z.boolean().optional(),
        target: z.number().int().optional(),
        notes: z.boolean().optional(),
        ranges: z.array(z.tuple([z.number().int(), z.number().int()])).min(1).max(5).optional(),
      })
      .refine(({ values, ranges = [] }) => ranges.every(([from, to]) => 1 <= from && from <= to && to <= values.length), "ranges must stay inside the row"),
  ),
});

const canteenLevel = z.strictObject({
  ...common,
  world: z.literal("canteen"),
  goal: z.discriminatedUnion("type", [
    z.strictObject({ type: z.literal("order"), rule: z.enum(["reversed", "sorted", "every-third", "take-turns"]) }),
    z.strictObject({ type: z.literal("balanced") }),
  ]),
  tests: testsOf(
    z.discriminatedUnion("show", [
      z.strictObject({ show: z.enum(["trays", "people"]), values: z.array(z.number().int().min(1).max(99)).min(1).max(8) }),
      z.strictObject({ show: z.literal("lids"), values: z.string().regex(/^[()[\]{}]{1,8}$/) }),
    ]),
  ),
});

const campusLevel = z.strictObject({
  ...common,
  world: z.literal("campus"),
  goal: z.discriminatedUnion("type", [
    z.strictObject({ type: z.literal("reached") }),
    z.strictObject({ type: z.literal("distances") }),
    z.strictObject({ type: z.literal("islands") }),
  ]),
  tests: testsOf(
    z.strictObject({
      map: z.array(z.string().regex(/^[.#D]{2,8}$/)).min(2).max(5).refine((rows) => rows.every((r) => r.length === rows[0].length), "rows must have the same length"),
    }),
  ),
});

const cityLevel = z.strictObject({
  ...common,
  world: z.literal("city"),
  goal: z.discriminatedUnion("type", [
    z.strictObject({ type: z.literal("distances") }),
    z.strictObject({ type: z.literal("latest") }),
    z.strictObject({ type: z.literal("path") }),
  ]),
  tests: testsOf(
    z
      .strictObject({
        /** Where places are drawn. Three rows look best on phones. */
        places: z.array(z.tuple([z.number().int().min(0).max(6), z.number().int().min(0).max(2)])).min(2).max(8),
        roads: z.array(z.tuple([z.number().int(), z.number().int(), z.number().int().min(1).max(99)])).min(1).max(14),
        target: z.number().int().optional(),
      })
      .refine(({ places, roads }) => roads.every(([a, b]) => a !== b && [a, b].every((p) => 1 <= p && p <= places.length)), "roads must join two different places")
      .refine(({ roads }) => new Set(roads.map(([a, b]) => `${Math.min(a, b)}-${Math.max(a, b)}`)).size === roads.length, "only one road between two places")
      .refine(({ places, target = 1 }) => 1 <= target && target <= places.length, "target must be a place"),
  ),
});

/** Add a line here for each new world. */
export const levelSchema = z.discriminatedUnion("world", [rowLevel, canteenLevel, campusLevel, cityLevel]);

export const packSchema = z.strictObject({
  title: z.string().min(3).max(32),
  blurb: z.string().min(5).max(120),
});

export type LevelFile = z.infer<typeof levelSchema>;

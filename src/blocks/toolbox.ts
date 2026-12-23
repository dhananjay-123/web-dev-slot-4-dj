import type { World } from "@/engine/world";
import type { Level } from "@/levels/types";
import { type BlockJson, numberShadow, OP_PREFIX } from "./convert";

const shadows = (values: Record<string, number>): BlockJson["inputs"] =>
  Object.fromEntries(Object.entries(values).map(([name, n]) => [name, { shadow: numberShadow(n) }]));

const DEFAULTS: Record<string, Record<string, number>> = {
  repeat: { TIMES: 3 },
  count: { FROM: 1, TO: 3 },
  set: { VALUE: 1 },
  change: { BY: 1 },
  math: { A: 1, B: 1 },
  compare: { A: 1, B: 1 },
};

/** The blocks a level offers: what the world can do first, then logic. */
export function toolboxBlocks(level: Pick<Level, "blocks" | "ops" | "vars">, world: World<never, never, never>): BlockJson[] {
  const ops = level.ops.map((name): BlockJson => {
    const op = world.ops.find((o) => o.name === name);
    if (!op) throw new Error(`World "${world.id}" has no operation "${name}".`);
    return { type: OP_PREFIX + name, inputs: shadows(Object.fromEntries(op.args.map((a, i) => [`ARG${i}`, a.default]))) };
  });
  const logic = level.blocks.flatMap((name): BlockJson[] => {
    // One ready-made block for each variable saves opening a menu.
    if (name === "var") return level.vars.map((v) => ({ type: "ab_var", fields: { VAR: v } }));
    const uses = name === "count" || name === "set" || name === "change";
    return [{ type: `ab_${name}`, inputs: shadows(DEFAULTS[name] ?? {}), ...(uses ? { fields: { VAR: level.vars.at(name === "set" ? -1 : 0) ?? "i" } } : {}) }];
  });
  return [...ops, ...logic];
}

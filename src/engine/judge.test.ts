import { describe, expect, it } from "vitest";
import { countBlocks, type Program } from "./ast";
import { judge, judgeOne, stars } from "./judge";
import { row, type RowGoal } from "./worlds/row";

const swap: Program = [{ do: "call", call: "swap", args: [1, 2] }];
const sorted: RowGoal = { type: "sorted" };

describe("judging", () => {
  it("catches answers that only work for the row on screen", () => {
    const j = judge(swap, row, sorted, [{ input: { values: [2, 1] } }, { input: { values: [1, 2] } }]);
    expect(j).toMatchObject({ passed: false, firstFailure: 1, steps: 2, blocks: 1 });
    expect(j.verdicts[1]).toMatchObject({ reason: "goal", focus: [0, 1] });
  });

  it("fails a run that breaks, even if the goal was already met", () => {
    const program: Program = [{ id: "b", do: "call", call: "swap", args: [1, 5] }];
    expect(judgeOne(program, row, sorted, { input: { values: [1, 2] } })).toMatchObject({
      passed: false, reason: "world", blockId: "b",
    });
  });

  it("enforces the move limit", () => {
    const test = { input: { values: [2, 1] }, maxActions: 1 };
    expect(judgeOne(swap, row, sorted, test).passed).toBe(true);
    const wasteful = [...swap, ...swap, ...swap];
    expect(judgeOne(wasteful, row, sorted, test)).toMatchObject({ passed: false, reason: "actions" });
  });

  it("gives stars for solving, few blocks and few steps", () => {
    const rules = { blocks: 3, steps: 10 };
    expect(stars({ passed: false, blocks: 1, steps: 1 }, rules)).toBe(0);
    expect(stars({ passed: true, blocks: 9, steps: 99 }, rules)).toBe(1);
    expect(stars({ passed: true, blocks: 3, steps: 11 }, rules)).toBe(2);
    expect(stars({ passed: true, blocks: 3, steps: 10 }, rules)).toBe(3);
  });

  it("counts nested blocks", () => {
    expect(countBlocks([{ do: "repeat", times: 2, body: [{ do: "if", cond: { hole: true }, then: swap, else: swap }] }])).toBe(4);
  });
});

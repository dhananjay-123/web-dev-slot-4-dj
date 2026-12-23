import { describe, expect, it } from "vitest";
import type { Program } from "@/engine/ast";
import { type BlockJson, toProgram, toWorkspace, type WorkspaceJson } from "./convert";

const workspace = (...blocks: BlockJson[]): WorkspaceJson => ({ blocks: { languageVersion: 0, blocks } });

describe("blocks to program", () => {
  it("ignores loose blocks and empty workspaces", () => {
    expect(toProgram({})).toEqual([]);
    expect(toProgram(workspace({ type: "op_swap" }, { type: "ab_start" }))).toEqual([]);
  });

  it("marks empty slots with the block they belong to", () => {
    const ws = workspace({ type: "ab_start", next: { block: { type: "ab_if", id: "q" } } });
    expect(toProgram(ws)).toEqual([{ id: "q", do: "if", cond: { id: "q", hole: true }, then: [] }]);
  });

  it("rejects blocks it doesn't know", () => {
    expect(() => toProgram(workspace({ type: "ab_start", next: { block: { type: "fly" } } }))).toThrow(/fly/);
  });
});

it("keeps every kind of block through a round trip", () => {
  const program: Program = [
    { id: "a", do: "while", cond: { id: "b", op: "and", a: { id: "c", not: { id: "d", op: "<=", a: 1, b: 2 } }, b: { id: "e", call: "bigger", args: [1, 2] } }, body: [] },
    { id: "f", do: "if", cond: { id: "f", hole: true }, then: [{ id: "g", do: "change", var: "i", by: -1 }], else: [] },
    { id: "h", do: "repeat", times: { id: "k", op: "*", a: { id: "l", var: "i" }, b: 3 }, body: [{ id: "m", do: "call", call: "swap", args: [1, 2] }] },
  ];
  expect(toProgram(toWorkspace(program))).toEqual(program);
});

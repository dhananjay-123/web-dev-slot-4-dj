import { describe, expect, it } from "vitest";
import type { Expr, Program } from "./ast";
import { generate } from "./codegen";
import { run } from "./interpreter";
import { row } from "./worlds/row";

const i: Expr = { var: "i" };
const bubble: Program = [
  { do: "repeat", times: { call: "students" }, body: [
    { do: "count", var: "i", from: 1, to: { op: "-", a: { call: "students" }, b: 1 }, body: [
      { do: "if", cond: { call: "bigger", args: [i, { op: "+", a: i, b: 1 }] },
        then: [{ do: "call", call: "swap", args: [i, { op: "+", a: i, b: 1 }] }] },
    ] },
  ] },
];

/** Runs generated JavaScript with the same operations the game has. */
function runJs(program: Program, values: number[]): number[] {
  const seats = [...values];
  const api = {
    students: () => seats.length,
    bigger: (a: number, b: number) => seats[a - 1] > seats[b - 1],
    swap: (a: number, b: number) => void ([seats[a - 1], seats[b - 1]] = [seats[b - 1], seats[a - 1]]),
  };
  new Function(...Object.keys(api), generate(program, "javascript"))(...Object.values(api));
  return seats;
}

describe("code export", () => {
  it("writes readable Python", () => {
    expect(generate(bubble, "python")).toBe(
      [
        "for _ in range(students()):",
        "    for i in range(1, students()):",
        "        if bigger(i, i + 1):",
        "            swap(i, i + 1)",
      ].join("\n"),
    );
  });

  it("writes JavaScript that gives the same result as the game", () => {
    const values = [5, 2, 9, 1, 7];
    const game = run(bubble, row, { values }).end.seats.map((s) => s.value);
    expect(runJs(bubble, values)).toEqual(game);
  });

  it("adds brackets only where they are needed", () => {
    const line = (value: Expr) => generate([{ do: "set", var: "x", value }], "python");
    expect(line({ op: "*", a: { op: "+", a: 1, b: 2 }, b: 3 })).toBe("x = (1 + 2) * 3");
    expect(line({ op: "+", a: { op: "*", a: 1, b: 2 }, b: 3 })).toBe("x = 1 * 2 + 3");
    expect(line({ op: "-", a: 5, b: { op: "-", a: 3, b: 1 } })).toBe("x = 5 - (3 - 1)");
    expect(line({ op: "/", a: 7, b: 2 })).toBe("x = 7 // 2");
    expect(line({ not: { op: "and", a: { op: "<", a: 1, b: 2 }, b: { op: ">", a: 1, b: 2 } } })).toBe("x = not (1 < 2 and 1 > 2)");
  });

  it("handles every kind of block in both languages", () => {
    const program: Program = [
      { do: "set", var: "x", value: { op: "/", a: { op: "+", a: 1, b: 2 }, b: 2 } },
      { do: "while", cond: { op: "or", a: { not: { op: "==", a: { var: "x" }, b: 1 } }, b: { op: "!=", a: 1, b: 2 } }, body: [] },
      { do: "if", cond: { hole: true }, then: [{ do: "change", var: "x", by: 1 }], else: [{ do: "call", call: "pick", args: [i] }] },
      { do: "repeat", times: 2, body: [{ do: "repeat", times: 3, body: [] }] },
    ];
    expect(generate(program, "python")).toMatchInlineSnapshot(`
      "i = 0
      x = (1 + 2) // 2
      while not x == 1 or 1 != 2:
          pass
      if ...:
          x += 1
      else:
          pick(i)
      for _ in range(2):
          for _ in range(3):
              pass"
    `);
    expect(generate(program, "javascript")).toMatchInlineSnapshot(`
      "let x = 0, i = 0;
      x = Math.floor((1 + 2) / 2);
      while (!(x === 1) || 1 !== 2) {
      }
      if (/* empty */) {
        x += 1;
      } else {
        pick(i);
      }
      for (let _ = 0; _ < 2; _++) {
        for (let _1 = 0; _1 < 3; _1++) {
        }
      }"
    `);
  });
});

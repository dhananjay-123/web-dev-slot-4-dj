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

  it("writes C++ that contest players will recognize", () => {
    expect(generate(bubble, "cpp")).toBe(
      [
        "int i = 0;",
        "for (int _ = 0; _ < students(); _++) {",
        "  for (i = 1; i <= students() - 1; i++) {",
        "    if (bigger(i, i + 1)) {",
        "      swap(i, i + 1);",
        "    }",
        "  }",
        "}",
      ].join("\n"),
    );
    expect(generate([{ do: "if", cond: { op: "and", a: { op: "==", a: 7, b: 1 }, b: { not: { op: "!=", a: 1, b: { op: "/", a: 4, b: 2 } } } }, then: [] }], "cpp")).toBe(
      "if (7 == 1 && !(1 != 4 / 2)) {\n}",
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

  it("matches the game for hundreds of random programs", () => {
    let seed = 42;
    const pick = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    const name = () => ["i", "j"][pick(2)];
    const value = (d = 0): Expr => {
      const k = pick(d > 1 ? 3 : 6);
      if (k < 1) return pick(5);
      if (k < 3) return { var: name() };
      if (k === 3) return { call: "students" };
      if (k === 4) return { call: "number_at", args: [1 + pick(4)] };
      return { op: (["+", "-", "*"] as const)[pick(3)], a: value(d + 1), b: value(d + 1) };
    };
    const block = (d: number): Program => Array.from({ length: 1 + pick(3) }, () => stmt(d));
    const stmt = (d: number): Program[number] => {
      const k = pick(d > 2 ? 3 : 7);
      if (k === 0) return { do: "set", var: name(), value: value() };
      if (k === 1) return { do: "change", var: name(), by: value() };
      if (k === 2) return { do: "call", call: "swap", args: [1 + pick(4), 1 + pick(4)] };
      if (k === 3) return { do: "repeat", times: value(), body: block(d + 1) };
      if (k === 4) return { do: "if", cond: { op: "<", a: value(), b: value() }, then: block(d + 1), else: block(d + 1) };
      return { do: "count", var: name(), from: value(), to: value(), body: block(d + 1) };
    };
    let compared = 0;
    for (let n = 0; n < 1500; n++) {
      const program: Program = [...block(0), { do: "set", var: "x", value: i }, { do: "set", var: "y", value: { var: "j" } }];
      const game = run(program, row, { values: [3, 1, 4, 2] });
      if (game.error) continue;
      compared += 1;
      const seats = [3, 1, 4, 2];
      const swap = (a: number, b: number) => void ([seats[a - 1], seats[b - 1]] = [seats[b - 1], seats[a - 1]]);
      const code = generate(program, "javascript");
      const [x, y] = new Function("students", "number_at", "swap", `${code}\nreturn [x, y];`)(() => 4, (k: number) => seats[k - 1], swap);
      const { vars, state } = game.frames.at(-1)!;
      expect({ code, x: x + 0, y: y + 0, seats }).toEqual({ code, x: vars.x + 0, y: vars.y + 0, seats: state.seats.map((s) => s.value) });
    }
    expect(compared).toBeGreaterThan(500);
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

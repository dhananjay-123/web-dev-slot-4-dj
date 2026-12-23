import { type World, type WorldOp, WorldError } from "../world";
import { answerOp } from "./answer";

/** A waiting line (queue), a pile (stack) and a table where things end up. */
export type CanteenInput =
  | { show: "trays" | "people"; values: number[] }
  /** Boxes and lids, such as "([])". */
  | { show: "lids"; values: string };

export interface Item {
  /** Place in the first line, from 0. Stays the same when it moves. */
  id: number;
  /** A number, or for lids: 1 to 3 for a box, -1 to -3 for the lid that fits it. */
  value: number;
}

export interface CanteenState {
  show: CanteenInput["show"];
  /** The first one is the front. */
  line: readonly Item[];
  /** The last one is on top. */
  pile: readonly Item[];
  table: readonly Item[];
  answer: number | null;
}

export type CanteenGoal = { type: "order"; rule: "reversed" | "sorted" | "every-third" | "take-turns" } | { type: "balanced" };

export const lidText = (value: number) => (value > 0 ? "([{"[value - 1] : ")]}"[-value - 1]);

function front(state: CanteenState): Item {
  if (!state.line.length) throw new WorldError("The line is empty.");
  return state.line[0];
}

function top(state: CanteenState): Item {
  if (!state.pile.length) throw new WorldError("The pile is empty.");
  return state.pile[state.pile.length - 1];
}

const ops: WorldOp<CanteenState>[] = [
  {
    name: "serve",
    label: "front goes to the table",
    tooltip: "The first in line leaves and goes to the table.",
    kind: "action",
    args: [],
    run(state) {
      const item = front(state);
      return { state: { ...state, line: state.line.slice(1), table: [...state.table, item] }, focus: [item.id] };
    },
  },
  {
    name: "to_back",
    label: "front goes to the back",
    tooltip: "The first in line joins the end of the line.",
    kind: "action",
    args: [],
    run(state) {
      const item = front(state);
      return { state: { ...state, line: [...state.line.slice(1), item] }, focus: [item.id] };
    },
  },
  {
    name: "push",
    label: "front goes on the pile",
    tooltip: "The first in line goes on top of the pile.",
    kind: "action",
    args: [],
    run(state) {
      const item = front(state);
      return { state: { ...state, line: state.line.slice(1), pile: [...state.pile, item] }, focus: [item.id] };
    },
  },
  {
    name: "pop",
    label: "top of the pile goes to the table",
    tooltip: "Only the top of the pile can be taken.",
    kind: "action",
    args: [],
    run(state) {
      const item = top(state);
      return { state: { ...state, pile: state.pile.slice(0, -1), table: [...state.table, item] }, focus: [item.id] };
    },
  },
  {
    name: "scoop",
    label: "give the front 1 scoop",
    tooltip: "The first in line now needs one scoop less.",
    kind: "action",
    args: [],
    run(state) {
      const item = front(state);
      if (item.value < 1) throw new WorldError("The front already has everything.", [item.id]);
      return { state: { ...state, line: [{ ...item, value: item.value - 1 }, ...state.line.slice(1)] }, focus: [item.id] };
    },
  },
  {
    name: "throw_pair",
    label: "put the lid on and take both away",
    tooltip: "The front closes the top of the pile, and both are gone.",
    kind: "action",
    args: [],
    run(state) {
      const [lid, box] = [front(state), top(state)];
      if (lid.value !== -box.value) throw new WorldError(`${lidText(lid.value)} doesn't fit on ${lidText(box.value)}.`, [lid.id, box.id]);
      return { state: { ...state, line: state.line.slice(1), pile: state.pile.slice(0, -1) }, focus: [lid.id, box.id] };
    },
  },
  answerOp(),
  {
    name: "front",
    label: "number at the front",
    tooltip: "The number of the first in line.",
    kind: "number",
    args: [],
    run(state) {
      const item = front(state);
      return { state, value: item.value, focus: [item.id] };
    },
  },
  {
    name: "top",
    label: "number on top",
    tooltip: "The number on top of the pile.",
    kind: "number",
    args: [],
    run(state) {
      const item = top(state);
      return { state, value: item.value, focus: [item.id] };
    },
  },
  {
    name: "line_empty",
    label: "line is empty",
    tooltip: "Yes if nobody is waiting.",
    kind: "boolean",
    args: [],
    silent: true,
    run: (state) => ({ state, value: state.line.length === 0 }),
  },
  {
    name: "pile_empty",
    label: "pile is empty",
    tooltip: "Yes if nothing is on the pile.",
    kind: "boolean",
    args: [],
    silent: true,
    run: (state) => ({ state, value: state.pile.length === 0 }),
  },
  {
    name: "is_box",
    label: "front is a box",
    tooltip: "Yes for ( [ and {. No for a lid.",
    kind: "boolean",
    args: [],
    run(state) {
      const item = front(state);
      return { state, value: item.value > 0, focus: [item.id] };
    },
  },
  {
    name: "fits",
    label: "front fits on the top",
    tooltip: "Yes if the lid at the front closes the box on top of the pile.",
    kind: "boolean",
    args: [],
    run(state) {
      const [lid, box] = [front(state), top(state)];
      return { state, value: lid.value === -box.value, focus: [lid.id, box.id] };
    },
  },
];

/** The order in which things should reach the table. */
function expected(rule: Extract<CanteenGoal, { type: "order" }>["rule"], line: readonly Item[]): Item[] {
  if (rule === "reversed") return [...line].reverse();
  if (rule === "sorted") return [...line].sort((a, b) => a.value - b.value);
  const queue = line.map((item) => ({ item, left: item.value }));
  const out: Item[] = [];
  while (queue.length) {
    if (rule === "every-third") queue.push(...queue.splice(0, 2));
    const next = queue.shift()!;
    next.left -= 1;
    if (rule === "every-third" || next.left <= 0) out.push(next.item);
    else queue.push(next);
  }
  return out;
}

export function balanced(line: readonly Item[]): boolean {
  const pile: number[] = [];
  for (const { value } of line) {
    if (value > 0) pile.push(value);
    else if (pile.pop() !== -value) return false;
  }
  return pile.length === 0;
}

export const canteen: World<CanteenInput, CanteenState, CanteenGoal> = {
  id: "canteen",
  ops,

  create: ({ show, values }) => ({
    show,
    line: (typeof values === "string" ? [...values].map((c) => ("([{".includes(c) ? "([{".indexOf(c) + 1 : -(")]}".indexOf(c) + 1))) : values).map((value, id) => ({ id, value })),
    pile: [],
    table: [],
    answer: null,
  }),

  check(goal, start, end) {
    if (goal.type === "balanced") {
      if (end.answer === null) return { ok: false, message: "You haven't given an answer yet." };
      const want = Number(balanced(start.line));
      if (end.answer === want) return { ok: true };
      return { ok: false, message: want ? "Everything is closed the right way, so the answer is 1." : "Something isn't closed the right way, so the answer is 0." };
    }
    const want = expected(goal.rule, start.line);
    // Students are told apart by where they stood. Trays with the same number are the same.
    const same = (a: Item, b: Item) => a.id === b.id || (start.show === "trays" && a.value === b.value);
    const who = (item: Item) => (start.show === "people" ? `the student who started in place ${item.id + 1}` : `tray ${start.line[item.id].value}`);
    const wrong = end.table.findIndex((item, i) => !same(item, want[i]));
    if (wrong >= 0) return { ok: false, message: `Place ${wrong + 1} on the table should be ${who(want[wrong])}.`, focus: [end.table[wrong].id] };
    const left = want.length - end.table.length;
    if (left > 0) return { ok: false, message: `${left} ${left === 1 ? "is" : "are"} not on the table yet.`, focus: [...end.line, ...end.pile].map((i) => i.id) };
    return { ok: true };
  },
};

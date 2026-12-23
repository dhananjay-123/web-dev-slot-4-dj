import { type OpResult, type World, type WorldOp, WorldError } from "../world";

/** Students standing in a row of seats, each with a number. Seats start at 1. */
export interface RowInput {
  values: number[];
  /** Cover the numbers until the program looks at them. */
  hidden?: boolean;
  /** The number to look for, or the sum two students should have. Used by the `target` block. */
  target?: number;
}

export interface Student {
  /** Stays with the student when they move, so the scene can animate them. */
  id: number;
  value: number;
  seen: boolean;
}

export interface RowState {
  seats: readonly Student[];
  /** Seat chosen with the `pick` block. */
  picked: number | null;
  /** Second seat, chosen with the `pick_two` block. */
  partner: number | null;
  /** Number given with the `answer` block. */
  answer: number | null;
  target: number | null;
}

export type RowGoal =
  | { type: "sorted" }
  | { type: "reversed" }
  | { type: "biggest-last" }
  | { type: "picked"; what: "biggest" | "target" }
  | { type: "pair" }
  | { type: "answer"; what: "sum" | "best-three" };

function seat(state: RowState, n: number): number {
  if (!Number.isInteger(n) || n < 1 || n > state.seats.length) {
    throw new WorldError(`There is no seat ${n}. This row has seats 1 to ${state.seats.length}.`);
  }
  return n - 1;
}

function look(state: RowState, places: number[]): RowState {
  if (places.every((p) => state.seats[p].seen)) return state;
  return { ...state, seats: state.seats.map((s, i) => (places.includes(i) ? { ...s, seen: true } : s)) };
}

const ops: WorldOp<RowState>[] = [
  {
    name: "swap",
    label: "swap seat %1 and %2",
    tooltip: "The two students trade places.",
    kind: "action",
    args: [{ name: "a", default: 1 }, { name: "b", default: 2 }],
    run(state, [a, b]): OpResult<RowState> {
      const i = seat(state, a);
      const j = seat(state, b);
      const seats = [...state.seats];
      [seats[i], seats[j]] = [seats[j], seats[i]];
      return { state: { ...state, seats }, focus: [i, j] };
    },
  },
  {
    name: "pick",
    label: "pick seat %1",
    tooltip: "Choose this student as your answer.",
    kind: "action",
    args: [{ name: "seat", default: 1 }],
    run(state, [n]) {
      const i = seat(state, n);
      return { state: { ...look(state, [i]), picked: i }, focus: [i] };
    },
  },
  {
    name: "pick_two",
    label: "pick seats %1 and %2",
    tooltip: "Choose these two students as your answer.",
    kind: "action",
    args: [{ name: "a", default: 1 }, { name: "b", default: 2 }],
    run(state, [a, b]) {
      const i = seat(state, a);
      const j = seat(state, b);
      if (i === j) throw new WorldError("Pick two different students.", [i]);
      return { state: { ...look(state, [i, j]), picked: i, partner: j }, focus: [i, j] };
    },
  },
  {
    name: "answer",
    label: "answer %1",
    tooltip: "Give this number as your answer.",
    kind: "action",
    args: [{ name: "number", default: 0 }],
    run: (state, [n]) => ({ state: { ...state, answer: n } }),
  },
  {
    name: "bigger",
    label: "seat %1 > seat %2",
    tooltip: "Yes if the first student has the bigger number.",
    kind: "boolean",
    args: [{ name: "a", default: 1 }, { name: "b", default: 2 }],
    run(state, [a, b]) {
      const i = seat(state, a);
      const j = seat(state, b);
      return { state: look(state, [i, j]), value: state.seats[i].value > state.seats[j].value, focus: [i, j] };
    },
  },
  {
    name: "number_at",
    label: "number at seat %1",
    tooltip: "The number this student has.",
    kind: "number",
    args: [{ name: "seat", default: 1 }],
    run(state, [n]) {
      const i = seat(state, n);
      return { state: look(state, [i]), value: state.seats[i].value, focus: [i] };
    },
  },
  {
    name: "students",
    label: "students",
    tooltip: "How many students are in this row.",
    kind: "number",
    args: [],
    silent: true,
    run: (state) => ({ state, value: state.seats.length }),
  },
  {
    name: "target",
    label: "wanted number",
    tooltip: "The number you are looking for.",
    kind: "number",
    args: [],
    silent: true,
    run(state) {
      if (state.target === null) throw new WorldError("Nobody is wanted in this level.");
      return { state, value: state.target };
    },
  },
];

export const row: World<RowInput, RowState, RowGoal> = {
  id: "row",
  ops,

  create: ({ values, hidden = false, target }) => ({
    seats: values.map((value, id) => ({ id, value, seen: !hidden })),
    picked: null,
    partner: null,
    answer: null,
    target: target ?? null,
  }),

  check(goal, start, end) {
    const values = end.seats.map((s) => s.value);
    const last = values.length - 1;
    switch (goal.type) {
      case "sorted": {
        const i = values.findIndex((v, k) => k > 0 && values[k - 1] > v);
        if (i < 0) return { ok: true };
        return { ok: false, message: `Not in order yet: ${values[i - 1]} is before ${values[i]}.`, focus: [i - 1, i] };
      }
      case "reversed": {
        const i = end.seats.findIndex((s, k) => s.id !== start.seats[last - k].id);
        if (i < 0) return { ok: true };
        return { ok: false, message: `Seat ${i + 1} should have ${start.seats[last - i].value}, not ${values[i]}.`, focus: [i] };
      }
      case "biggest-last": {
        const max = Math.max(...values);
        if (values[last] === max) return { ok: true };
        return { ok: false, message: `${max} is the biggest, but isn't in the last seat.`, focus: [values.indexOf(max)] };
      }
      case "picked": {
        if (end.picked === null) return { ok: false, message: "You haven't picked anyone yet." };
        const got = values[end.picked];
        const want = goal.what === "biggest" ? Math.max(...values) : end.target;
        if (got === want) return { ok: true };
        const message = goal.what === "biggest" ? `You picked ${got}, but ${want} is bigger.` : `You picked ${got}, but ${want} was wanted.`;
        return { ok: false, message, focus: [end.picked] };
      }
      case "pair": {
        if (end.picked === null || end.partner === null) return { ok: false, message: "You haven't picked two students yet." };
        const [a, b] = [values[end.picked], values[end.partner]];
        if (a + b === end.target) return { ok: true };
        return { ok: false, message: `${a} + ${b} is ${a + b}, but ${end.target} was wanted.`, focus: [end.picked, end.partner] };
      }
      case "answer": {
        if (end.answer === null) return { ok: false, message: "You haven't given an answer yet." };
        const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
        const want = goal.what === "sum" ? sum(values) : Math.max(...values.slice(2).map((_, i) => sum(values.slice(i, i + 3))));
        if (end.answer === want) return { ok: true };
        return { ok: false, message: `You answered ${end.answer}, but ${want} is right.` };
      }
    }
  },
};

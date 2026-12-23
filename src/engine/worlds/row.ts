import { type OpResult, type World, type WorldOp, WorldError } from "../world";

/** Students standing in a row of seats, each with a number. Seats start at 1. */
export interface RowInput {
  values: number[];
  /** Cover the numbers until the program looks at them. */
  hidden?: boolean;
  /** The number to look for, used by the `target` block. */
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
  target: number | null;
}

export type RowGoal =
  | { type: "sorted" }
  | { type: "reversed" }
  | { type: "biggest-last" }
  | { type: "picked"; what: "biggest" | "target" };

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
    }
  },
};

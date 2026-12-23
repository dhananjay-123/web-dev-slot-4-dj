import { type World, type WorldOp, WorldError } from "../world";
import { answerOp } from "./answer";

/** A map of rooms seen from above, and a queue of rooms to visit. */
export interface CampusInput {
  /** One string for each row: `.` is a room, `#` a wall and `D` a room with a door. */
  map: string[];
}

export interface CampusState {
  width: number;
  /** Rooms are numbered from 1, row by row. These lists start at 0. */
  walls: readonly boolean[];
  doors: readonly number[];
  numbers: readonly (number | null)[];
  queue: readonly number[];
  /** Room that was last taken from the queue. */
  at: number | null;
  answer: number | null;
}

export type CampusGoal = { type: "reached" } | { type: "distances" } | { type: "islands" };

/** Up, right, down, left. */
const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const QUEUE_LIMIT = 100;

/** The room on one side of another, or null for a wall and the edge of the map. */
function neighbour(s: CampusState, place: number, side: number): number | null {
  const x = (place % s.width) + SIDES[side][0];
  const y = Math.floor(place / s.width) + SIDES[side][1];
  const next = y * s.width + x;
  return x < 0 || x >= s.width || y < 0 || next >= s.walls.length || s.walls[next] ? null : next;
}

function room(state: CampusState, n: number): number {
  if (!Number.isInteger(n) || n < 1 || n > state.walls.length) throw new WorldError(`There is no room ${n}.`);
  if (state.walls[n - 1]) throw new WorldError(`Place ${n} is a wall, not a room.`, [n - 1]);
  return n - 1;
}

const ops: WorldOp<CampusState>[] = [
  {
    name: "write",
    label: "in room %1 write %2",
    tooltip: "Put a number in this room. A room with a number isn't new anymore.",
    kind: "action",
    args: [{ name: "room", default: 1 }, { name: "number", default: 0 }],
    run(state, [r, n]) {
      const i = room(state, r);
      return { state: { ...state, numbers: state.numbers.map((old, k) => (k === i ? n : old)) }, focus: [i] };
    },
  },
  {
    name: "join",
    label: "add room %1 to the queue",
    tooltip: "The room joins the end of the queue.",
    kind: "action",
    args: [{ name: "room", default: 1 }],
    run(state, [r]) {
      const i = room(state, r);
      if (state.queue.length >= QUEUE_LIMIT) throw new WorldError("The queue is far too long. Are you adding rooms again that you already visited?", [i]);
      return { state: { ...state, queue: [...state.queue, i] }, focus: [i] };
    },
  },
  answerOp(),
  {
    name: "take",
    label: "take the first room",
    tooltip: "Removes the first room from the queue and gives you its place.",
    kind: "number",
    args: [],
    run(state) {
      if (!state.queue.length) throw new WorldError("The queue is empty.");
      const [i, ...queue] = state.queue;
      return { state: { ...state, queue, at: i }, value: i + 1, focus: [i] };
    },
  },
  {
    name: "queue_empty",
    label: "queue is empty",
    tooltip: "Yes if no room is waiting.",
    kind: "boolean",
    args: [],
    silent: true,
    run: (state) => ({ state, value: state.queue.length === 0 }),
  },
  {
    name: "is_new",
    label: "room %1 is new",
    tooltip: "Yes if it is a room without a number. No for walls and the edge of the map.",
    kind: "boolean",
    args: [{ name: "room", default: 1 }],
    run(state, [r]) {
      const i = r - 1;
      const exists = i >= 0 && i < state.walls.length && !state.walls[i];
      return { state, value: exists && state.numbers[i] === null, focus: exists ? [i] : [] };
    },
  },
  {
    name: "number_in",
    label: "number in room %1",
    tooltip: "The number you wrote in this room.",
    kind: "number",
    args: [{ name: "room", default: 1 }],
    run(state, [r]) {
      const i = room(state, r);
      const value = state.numbers[i];
      if (value === null) throw new WorldError(`Room ${r} has no number yet.`, [i]);
      return { state, value, focus: [i] };
    },
  },
  {
    name: "beside",
    label: "room on side %1 of %2",
    tooltip: "Sides: 1 up, 2 right, 3 down, 4 left. Gives 0 for a wall or the edge.",
    kind: "number",
    args: [{ name: "side", default: 1 }, { name: "room", default: 1 }],
    silent: true,
    run(state, [side, r]) {
      const i = room(state, r);
      if (!SIDES[side - 1]) throw new WorldError(`There is no side ${side}. Sides go from 1 to 4.`, [i]);
      const next = neighbour(state, i, side - 1);
      return { state, value: next === null ? 0 : next + 1 };
    },
  },
  {
    name: "door",
    label: "room of door %1",
    tooltip: "The room where this door is.",
    kind: "number",
    args: [{ name: "door", default: 1 }],
    silent: true,
    run(state, [d]) {
      const place = state.doors[d - 1];
      if (place === undefined) throw new WorldError(`There is no door ${d}. This map has ${state.doors.length}.`);
      return { state, value: place + 1 };
    },
  },
  {
    name: "doors",
    label: "doors",
    tooltip: "How many doors this map has.",
    kind: "number",
    args: [],
    silent: true,
    run: (state) => ({ state, value: state.doors.length }),
  },
  {
    name: "places",
    label: "places on the map",
    tooltip: "How many places there are, walls included.",
    kind: "number",
    args: [],
    silent: true,
    run: (state) => ({ state, value: state.walls.length }),
  },
];

/** Steps from the nearest of these places, or null where nobody can get. */
function distances(s: CampusState, from: readonly number[]): (number | null)[] {
  const out: (number | null)[] = s.walls.map(() => null);
  const queue = [...from];
  for (const i of from) out[i] = 0;
  for (const i of queue) {
    for (let side = 0; side < 4; side++) {
      const next = neighbour(s, i, side);
      if (next === null || out[next] !== null) continue;
      out[next] = out[i]! + 1;
      queue.push(next);
    }
  }
  return out;
}

function islands(s: CampusState): number {
  const seen = new Set<number>();
  let count = 0;
  s.walls.forEach((wall, i) => {
    if (wall || seen.has(i)) return;
    count += 1;
    distances(s, [i]).forEach((d, k) => d !== null && seen.add(k));
  });
  return count;
}

export const campus: World<CampusInput, CampusState, CampusGoal> = {
  id: "campus",
  ops,

  create({ map }) {
    const places = [...map.join("")];
    return {
      width: map[0].length,
      walls: places.map((c) => c === "#"),
      doors: places.flatMap((c, i) => (c === "D" ? [i] : [])),
      numbers: places.map(() => null),
      queue: [],
      at: null,
      answer: null,
    };
  },

  check(goal, start, end) {
    if (goal.type === "islands") {
      if (end.answer === null) return { ok: false, message: "You haven't given an answer yet." };
      const want = islands(start);
      return end.answer === want ? { ok: true } : { ok: false, message: `You answered ${end.answer}, but ${want} is right.` };
    }
    const want = distances(start, start.doors);
    const missed = want.findIndex((d, i) => d !== null && end.numbers[i] === null);
    if (missed >= 0) return { ok: false, message: `Room ${missed + 1} can be reached, but has no number.`, focus: [missed] };
    const extra = end.numbers.findIndex((n, i) => n !== null && want[i] === null);
    if (extra >= 0) return { ok: false, message: `Nobody can walk to room ${extra + 1}, so it shouldn't have a number.`, focus: [extra] };
    if (goal.type === "distances") {
      const wrong = want.findIndex((d, i) => d !== end.numbers[i]);
      if (wrong >= 0) return { ok: false, message: `Room ${wrong + 1} says ${end.numbers[wrong]}, but the nearest door is ${want[wrong]} steps away.`, focus: [wrong] };
    }
    return { ok: true };
  },
};

import { type World, type WorldOp, WorldError } from "../world";
import { answerOp } from "./answer";

/** Places joined by roads of different lengths. Every trip starts at place 1. */
export interface CityInput {
  /** Where each place is drawn: x from 0 to 6, y from 0 to 3. */
  places: [number, number][];
  /** Two places and the length of the road between them. Roads go both ways. */
  roads: [number, number, number][];
  /** The place to walk to, for levels that ask for the way. */
  target?: number;
}

export interface CityState {
  places: readonly (readonly [number, number])[];
  roads: CityInput["roads"];
  distances: readonly (number | null)[];
  /** Places that were taken. Their distance is final. */
  done: readonly boolean[];
  /** Place taken last, starting at 0 like all indexes here. */
  at: number | null;
  target: number | null;
  /** The way walked back from the target, target first. */
  walk: readonly number[];
  answer: number | null;
}

export type CityGoal = { type: "distances" } | { type: "latest" } | { type: "path" };

/** What `distance` gives for a place nobody has reached. Larger than any real distance in a level. */
export const UNKNOWN = 999;

function place(state: CityState, n: number): number {
  if (!Number.isInteger(n) || n < 1 || n > state.places.length) throw new WorldError(`There is no place ${n}. This city has places 1 to ${state.places.length}.`);
  return n - 1;
}

/** Roads of a place, in the order of the level file. */
const roadsAt = (s: Pick<CityState, "roads">, i: number) =>
  s.roads.flatMap(([a, b, length]) => (a - 1 === i ? [{ to: b - 1, length }] : b - 1 === i ? [{ to: a - 1, length }] : []));

function road(state: CityState, k: number, i: number) {
  const roads = roadsAt(state, i);
  if (!roads[k - 1]) throw new WorldError(`Place ${i + 1} has no road ${k}. It has ${roads.length}.`, [i]);
  return roads[k - 1];
}

/** The open place with the smallest distance, or -1. */
function nearest(s: Pick<CityState, "distances" | "done">): number {
  let best = -1;
  s.distances.forEach((d, i) => {
    if (d !== null && !s.done[i] && (best < 0 || d < s.distances[best]!)) best = i;
  });
  return best;
}

const ops: WorldOp<CityState>[] = [
  {
    name: "set_distance",
    label: "set distance of place %1 to %2",
    tooltip: "Write how far this place is from place 1. That opens the place, unless it was already taken.",
    kind: "action",
    args: [{ name: "place", default: 1 }, { name: "distance", default: 0 }],
    run(state, [p, d]) {
      const i = place(state, p);
      return { state: { ...state, distances: state.distances.map((old, k) => (k === i ? d : old)) }, focus: [i] };
    },
  },
  {
    name: "walk_to",
    label: "walk to place %1",
    tooltip: "Take the road from where you stand to this place.",
    kind: "action",
    args: [{ name: "place", default: 1 }],
    run(state, [p]) {
      const i = place(state, p);
      const from = state.walk.at(-1);
      if (from === undefined) throw new WorldError("Nobody is walking in this level.");
      if (!roadsAt(state, from).some((r) => r.to === i)) throw new WorldError(`There is no road from place ${from + 1} to place ${p}.`, [from, i]);
      return { state: { ...state, walk: [...state.walk, i] }, focus: [from, i] };
    },
  },
  answerOp(),
  {
    name: "take_nearest",
    label: "take the nearest open place",
    tooltip: "Of all open places, takes the one with the smallest distance. It is closed after that.",
    kind: "number",
    args: [],
    run(state) {
      const i = nearest(state);
      if (i < 0) throw new WorldError("No place is open. A place opens when you set its distance.");
      return { state: { ...state, done: state.done.map((old, k) => old || k === i), at: i }, value: i + 1, focus: [i] };
    },
  },
  {
    name: "none_open",
    label: "no place is open",
    tooltip: "Yes if every place with a distance was taken.",
    kind: "boolean",
    args: [],
    silent: true,
    run: (state) => ({ state, value: nearest(state) < 0 }),
  },
  {
    name: "distance",
    label: "distance of place %1",
    tooltip: `The distance you wrote there, or ${UNKNOWN} if there is none yet.`,
    kind: "number",
    args: [{ name: "place", default: 1 }],
    run(state, [p]) {
      const i = place(state, p);
      return { state, value: state.distances[i] ?? UNKNOWN, focus: [i] };
    },
  },
  {
    name: "road_length",
    label: "length of road %1 at place %2",
    tooltip: "How long this road is.",
    kind: "number",
    args: [{ name: "road", default: 1 }, { name: "place", default: 1 }],
    run(state, [k, p]) {
      const i = place(state, p);
      const { to, length } = road(state, k, i);
      return { state, value: length, focus: [i, to] };
    },
  },
  {
    name: "road_end",
    label: "where road %1 at place %2 goes",
    tooltip: "The place at the other end of this road.",
    kind: "number",
    args: [{ name: "road", default: 1 }, { name: "place", default: 1 }],
    silent: true,
    run: (state, [k, p]) => ({ state, value: road(state, k, place(state, p)).to + 1 }),
  },
  {
    name: "roads_at",
    label: "roads at place %1",
    tooltip: "How many roads this place has.",
    kind: "number",
    args: [{ name: "place", default: 1 }],
    silent: true,
    run: (state, [p]) => ({ state, value: roadsAt(state, place(state, p)).length }),
  },
  {
    name: "city_places",
    label: "places",
    tooltip: "How many places this city has.",
    kind: "number",
    args: [],
    silent: true,
    run: (state) => ({ state, value: state.places.length }),
  },
  {
    name: "goal_place",
    label: "goal",
    tooltip: "The place with the flag.",
    kind: "number",
    args: [],
    silent: true,
    run(state) {
      if (state.target === null) throw new WorldError("This level has no goal place.");
      return { state, value: state.target + 1 };
    },
  },
];

/** The real distances. Checks every road again and again until nothing gets shorter. */
function shortest(s: Pick<CityState, "places" | "roads">): (number | null)[] {
  const out: (number | null)[] = s.places.map((_, i) => (i === 0 ? 0 : null));
  for (let round = 1; round < s.places.length; round++) {
    s.places.forEach((_, i) => {
      if (out[i] === null) return;
      for (const { to, length } of roadsAt(s, i)) if (out[to] === null || out[i]! + length < out[to]!) out[to] = out[i]! + length;
    });
  }
  return out;
}

export const city: World<CityInput, CityState, CityGoal> = {
  id: "city",
  ops,

  create: ({ places, roads, target }) => ({
    places,
    roads,
    distances: places.map(() => null),
    done: places.map(() => false),
    at: null,
    target: target === undefined ? null : target - 1,
    walk: target === undefined ? [] : [target - 1],
    answer: null,
  }),

  check(goal, start, end) {
    const want = shortest(start);
    switch (goal.type) {
      case "distances": {
        const i = want.findIndex((d, k) => d !== end.distances[k]);
        if (i < 0) return { ok: true };
        const got = end.distances[i];
        return { ok: false, message: got === null ? `Place ${i + 1} has no distance yet.` : `Place ${i + 1} says ${got}, but the shortest way is ${want[i] ?? "unknown"}.`, focus: [i] };
      }
      case "latest": {
        if (end.answer === null) return { ok: false, message: "You haven't given an answer yet." };
        const last = Math.max(...want.map((d) => d ?? 0));
        return end.answer === last ? { ok: true } : { ok: false, message: `You answered ${end.answer}, but the last place hears it after ${last}.`, focus: [want.indexOf(last)] };
      }
      case "path": {
        const here = end.walk.at(-1);
        if (here !== 0) return { ok: false, message: "The walk has to end at place 1.", focus: here === undefined ? [] : [here] };
        const length = end.walk.slice(1).reduce((total, to, k) => total + roadsAt(end, end.walk[k]).find((r) => r.to === to)!.length, 0);
        const best = want[start.target ?? 0];
        return length === best ? { ok: true } : { ok: false, message: `Your way is ${length} long, but there is one of ${best}.`, focus: [...end.walk] };
      }
    }
  },
};

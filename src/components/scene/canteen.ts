import { type CanteenState, type Item, lidText } from "@/engine/worlds/canteen";
import { box, confetti, dust, ease, fill, label, MATERIALS, materialTile, mix, outdoors, PERSON, person, plankTile, poster, totalsBar } from "./art";
import type { Scene, SceneFrame } from "./types";

const GROUND = 22;
/** Trays and boxes are this big. People are taller, and carry a tag. */
const WIDE = 20;
const HIGH = 12;
const LID_COLORS = [0, 6, 7, 8];

interface Spot {
  x: number;
  y: number;
}

/** Where everything stands: the line on the upper counter, the pile on the right, the table below. */
function spots(s: CanteenState, w: number, ground: number): Map<number, Spot> {
  const n = s.line.length + s.pile.length + s.table.length;
  const usesPile = s.show !== "people";
  const right = usesPile ? w - 34 : w - 6;
  const cell = Math.min(24, (right - 6) / Math.max(n, 1));
  const out = new Map<number, Spot>();
  // The front of the line is next to the pile.
  s.line.forEach((item, i) => out.set(item.id, { x: right - cell * (i + 0.5), y: counter(ground) }));
  s.pile.forEach((item, i) => out.set(item.id, { x: w - 17, y: ground - 3 - i * HIGH }));
  s.table.forEach((item, i) => out.set(item.id, { x: 6 + cell * (i + 0.5), y: ground - 3 }));
  return out;
}

/** Height of the upper counter. */
const counter = (ground: number) => Math.round(ground / 2) + 4;

const nameOf = (s: CanteenState, item: Item) => (s.show === "lids" ? lidText(item.value) : String(item.value));

export const canteenScene: Scene<CanteenState> = {
  minSize: (s) => ({ width: Math.max(150, (s.line.length + s.pile.length + s.table.length) * 21 + 44), height: 134 }),

  describe(s) {
    const list = (items: readonly Item[]) => items.map((i) => nameOf(s, i)).join(", ") || "nothing";
    const pile = s.show === "people" ? "" : ` On the pile, from the bottom: ${list(s.pile)}.`;
    return `In line, front first: ${list(s.line)}.${pile} On the table: ${list(s.table)}.${s.answer === null ? "" : ` The answer given is ${s.answer}.`}`;
  },

  draw(ctx, f: SceneFrame<CanteenState>) {
    const { width: w, height: h, moment, mood, moodTime, time, font } = f;
    const { before, after, frame, t } = moment;
    const ground = h - GROUND;
    const people = after.show === "people";
    outdoors(ctx, w, h, ground, time);

    const shelf = counter(ground);
    const right = people ? w : w - 34;
    fill(ctx, plankTile(), 0, shelf, right, 6);
    box(ctx, 0, shelf, right, 1, "#e6bd84");
    box(ctx, 0, shelf + 6, right, 1, "#1d2a2e");
    fill(ctx, plankTile(), 2, ground - 3, right - 4, 5);
    box(ctx, 2, ground - 3, right - 4, 1, "#e6bd84");
    label(ctx, "Line", 14, shelf + 14, { bg: "#fff6dc", color: "#1b2226", font });
    label(ctx, "Table", 16, ground + 13, { bg: "#fff6dc", color: "#1b2226", font });
    label(ctx, "Front", right - 15, shelf + 14, { bg: "#fff6dc", color: "#1b2226", font });
    if (!people) {
      fill(ctx, plankTile(), w - 31, ground - 3, 28, 5);
      box(ctx, w - 31, ground - 3, 28, 1, "#e6bd84");
      label(ctx, "Pile", w - 17, ground + 13, { bg: "#fff6dc", color: "#1b2226", font });
    }
    if (after.answer !== null) poster(ctx, 5, "Answer", after.answer, font);
    totalsBar(ctx, w / 2, 9, Object.entries(frame?.vars ?? {}), font);

    const from = spots(before, w, ground);
    const to = spots(after, w, ground);
    const focus = new Set(mood === "idle" ? frame?.focus : []);
    const p = ease(t);
    // What disappears in this moment floats up before it's gone.
    const gone = [...before.line, ...before.pile].filter((i) => !to.has(i.id));
    const all = [...after.table, ...after.line, ...after.pile];
    // The one that travels furthest is drawn in front.
    const travel = (i: Item) => Math.abs(from.get(i.id)!.x - to.get(i.id)!.x) + Math.abs(from.get(i.id)!.y - to.get(i.id)!.y);
    if (t < 1) all.sort((a, b) => Number(focus.has(a.id)) - Number(focus.has(b.id)) || travel(a) - travel(b));

    for (const item of [...(t < 1 ? gone : []), ...all]) {
      const a = from.get(item.id)!;
      const b = to.get(item.id) ?? { x: a.x, y: a.y - 40 };
      const moved = Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 0.5;
      const chosen = focus.has(item.id);
      const bad = mood === "fail" && f.bad.includes(item.id);
      const place = after.table.findIndex((i) => i.id === item.id);
      const cheer = mood === "win" && place >= 0 ? Math.abs(Math.sin((moodTime * 1.6 - place * 0.12) * Math.PI)) * 6 : 0;
      const x = mix(a.x, b.x, p) + (bad && moodTime < 0.9 ? Math.sin(moodTime * 40) * 1.5 : 0);
      const y = mix(a.y, b.y, p) - (moved && chosen && t < 1 ? Math.sin(Math.PI * p) * 14 : 0) - cheer;
      const tag = { bg: bad ? "#ff8f7d" : chosen ? "#ffe680" : "#ffffff", color: "#1b2226", font };
      if (people) {
        person(ctx, item.id, x, y, mood === "win" ? "happy" : bad ? "worried" : "calm", moved && t < 1 ? Math.sin(p * 20) : 0);
        label(ctx, nameOf(after, item), x, y - PERSON.height - 7, tag);
      } else {
        thing(ctx, after, item, x, y, tag);
      }
      if (bad) dust(ctx, x, y, moodTime);
    }
    if (mood === "win") confetti(ctx, w, h, moodTime);
  },
};

/** A tray, a box or a lid. */
function thing(ctx: CanvasRenderingContext2D, s: CanteenState, item: Item, x: number, y: number, tag: { bg: string; color: string; font: string }) {
  const lids = s.show === "lids";
  const m = lids ? LID_COLORS[Math.abs(item.value)] : (item.value - 1) % MATERIALS.length;
  const left = Math.round(x - WIDE / 2);
  const top = Math.round(y) - HIGH + 1;
  box(ctx, left - 1, top - 1, WIDE + 2, HIGH + 1, tag.bg === "#ffffff" ? "#1d2a2e" : tag.bg);
  fill(ctx, materialTile(m), left, top, WIDE, HIGH - 1);
  box(ctx, left, top, WIDE, 1, MATERIALS[m].top);
  label(ctx, nameOf(s, item), x, top + 5, { ...tag, bg: lids && item.value < 0 ? "#cdd5d9" : tag.bg });
}

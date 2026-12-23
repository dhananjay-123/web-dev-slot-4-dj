import type { RowState, Student } from "@/engine/worlds/row";
import { box, label, MATERIALS, materialTile, mysteryTile, outdoors, PERSON, person, tower } from "./art";
import type { Scene, SceneFrame } from "./types";

const GROUND = 34;
/** Student, number tag and room to jump, above the tallest tower. */
const HEADROOM = PERSON.height + 26;
const CONFETTI = ["#ff9c7d", "#f6d17d", "#8be2ac", "#83dce7", "#c4a7ff", "#ffffff"];

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** 0 for the smallest number in the row, 1 for the next one, and so on. */
function ranks(seats: readonly Student[]): Map<number, number> {
  const sorted = [...new Set(seats.map((s) => s.value))].sort((a, b) => a - b);
  return new Map(seats.map((s) => [s.id, sorted.indexOf(s.value)]));
}

export const rowScene: Scene<RowState> = {
  minSize: (state) => ({ width: state.seats.length * 24 + 12, height: 130 }),

  describe(state) {
    const seats = state.seats.map((s, i) => `seat ${i + 1}: ${s.seen ? s.value : "covered"}${state.picked === i || state.partner === i ? " (picked)" : ""}`);
    const wanted = state.target === null ? "" : ` The wanted number is ${state.target}.`;
    const answer = state.answer === null ? "" : ` The answer given is ${state.answer}.`;
    return `A row of ${seats.length} students. ${seats.join(", ")}.${wanted}${answer}`;
  },

  draw(ctx, f: SceneFrame<RowState>) {
    const { width: w, height: h, moment, mood, moodTime, time, font } = f;
    const { before, after, frame, t } = moment;
    const ground = h - GROUND;
    outdoors(ctx, w, h, ground, time);

    if (after.target !== null) poster(ctx, 5, "Wanted", after.target, font);
    if (after.answer !== null) poster(ctx, 5, "Answer", after.answer, font);

    const n = after.seats.length;
    const cell = Math.min(38, Math.floor((w - 8) / n));
    const left = Math.round((w - cell * n) / 2);
    const middle = (seat: number) => left + cell * seat + cell / 2;
    const towerWidth = Math.min(20, cell - 6);
    const rank = ranks(after.seats);
    const totals = Object.entries(frame?.vars ?? {}).filter(([, value]) => value < 1 || value > n);
    const headroom = HEADROOM + (totals.length ? 14 : 0);
    const slab = Math.max(4, Math.min(12, Math.floor((ground - headroom) / Math.max(...rank.values(), 1))));
    const heightOf = (s: Student) => (s.seen ? slab * (rank.get(s.id)! + 1) : slab * 2);
    const focused = new Set(mood === "idle" ? frame?.focus : []);
    const p = ease(t);

    // Seat numbers, and signs that show which seat a variable points at.
    const signs = new Map<number, string[]>();
    for (const [name, value] of Object.entries(frame?.vars ?? {})) {
      if (value >= 1 && value <= n) signs.set(value - 1, [...(signs.get(value - 1) ?? []), name]);
    }
    // Totals and other values that aren't a seat are shown at the top.
    totals.forEach(([name, value], k) => {
      const x = w / 2 + (k - (totals.length - 1) / 2) * 56;
      label(ctx, name, x - 11, 9, { bg: "#c4a7ff", color: "#1d1633", font });
      label(ctx, String(value), x + 15, 9, { bg: "#ffffff", color: "#1b2226", font });
    });
    for (let i = 0; i < n; i++) {
      label(ctx, String(i + 1), middle(i), ground + 12, { color: "#fff6dc", font });
      const names = signs.get(i);
      if (names) label(ctx, names.join(" "), middle(i), ground + 26, { bg: "#c4a7ff", color: "#1d1633", font });
    }

    const people = after.seats.map((s, to) => {
      const from = before.seats.findIndex((b) => b.id === s.id);
      return { s, from, to, old: before.seats[from] };
    });
    // Whoever moves is drawn last, in front of the others.
    people.sort((a, b) => Number(a.from !== a.to) - Number(b.from !== b.to));

    for (const { s, from, to, old } of people) {
      const moving = from !== to && t < 1;
      let x = mix(middle(from), middle(to), p);
      const lift = moving ? Math.sin(Math.PI * p) * (to > from ? 16 : 6) : 0;
      const bad = mood === "fail" && f.bad.includes(to);
      if (bad && moodTime < 0.9) x += Math.sin(moodTime * 40) * 1.5;
      const cheer = mood === "win" ? Math.abs(Math.sin((moodTime * 1.6 - to * 0.12) * Math.PI)) * 6 : 0;
      const height = Math.round(mix(heightOf(old), heightOf(s), p));
      const base = ground - Math.round(lift);
      const seen = old.seen || (s.seen && t > 0.35);
      const m = rank.get(s.id)! % MATERIALS.length;

      if (focused.has(to) || bad) {
        const glow = bad ? "#ff5a4a" : frame?.kind === "act" ? "#8be2ac" : "#fff3a8";
        box(ctx, x - towerWidth / 2 - 3, base - height - 3, towerWidth + 6, height + 3, glow);
      }
      tower(ctx, seen ? materialTile(m) : mysteryTile(), seen ? MATERIALS[m].top : "#7a68b8", Math.round(x - towerWidth / 2), base, towerWidth, height, slab);
      const feet = base - height - Math.round(cheer);
      person(ctx, s.id, x, feet, mood === "win" ? "happy" : bad ? "worried" : "calm", moving ? Math.sin(p * 20) : 0);
      const tag = feet - PERSON.height - 8;
      label(ctx, seen ? String(s.value) : "?", x, tag, {
        bg: bad ? "#ff8f7d" : focused.has(to) ? "#ffe680" : seen ? "#ffffff" : "#c4a7ff",
        color: "#1b2226",
        font,
      });
      if ((after.picked === to || after.partner === to) && t > 0.3) arrow(ctx, x, tag - 10 + Math.round(Math.sin(time * 5)));
      if (bad) dust(ctx, x, base, moodTime);
    }
    if (mood === "win") confetti(ctx, w, h, moodTime);
  },
};

function poster(ctx: CanvasRenderingContext2D, x: number, title: string, target: number, font: string) {
  box(ctx, x, 5, 44, 28, "#1d2a2e");
  box(ctx, x + 1, 6, 42, 26, "#e8c98f");
  box(ctx, x + 1, 6, 42, 1, "#fff0cc");
  label(ctx, title, x + 22, 13, { color: "#5a3414", font });
  label(ctx, String(target), x + 22, 24, { bg: "#ffffff", color: "#1b2226", font });
}

function arrow(ctx: CanvasRenderingContext2D, x: number, y: number) {
  box(ctx, x - 3, y - 6, 6, 5, "#1d2a2e");
  box(ctx, x - 5, y - 2, 10, 3, "#1d2a2e");
  box(ctx, x - 3, y, 6, 3, "#1d2a2e");
  box(ctx, x - 2, y - 5, 4, 5, "#f6d17d");
  box(ctx, x - 4, y - 1, 8, 1, "#f6d17d");
  box(ctx, x - 2, y, 4, 2, "#f6d17d");
}

function dust(ctx: CanvasRenderingContext2D, x: number, y: number, time: number) {
  if (time > 0.8) return;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI;
    const d = 6 + time * 26;
    const size = Math.max(1, Math.round(4 - time * 4));
    box(ctx, x + Math.cos(a) * d, y - Math.sin(a) * d * 0.7, size, size, i % 2 ? "#d9cdb8" : "#a08c74");
  }
}

function confetti(ctx: CanvasRenderingContext2D, w: number, h: number, time: number) {
  if (time > 4) return;
  for (let i = 0; i < 46; i++) {
    const x = (i * 53.7) % w;
    const y = -10 - ((i * 29) % 60) + time * (42 + (i % 5) * 9);
    if (y < h) box(ctx, x + Math.sin(time * 3 + i) * 4, y, 3, 3, CONFETTI[i % CONFETTI.length]);
  }
}

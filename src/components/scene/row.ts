import type { RowState, Student } from "@/engine/worlds/row";
import { arrow, box, confetti, dust, ease, label, MATERIALS, materialTile, mix, mysteryTile, outdoors, PERSON, person, poster, totalsBar, tower } from "./art";
import type { Scene, SceneFrame } from "./types";

const GROUND = 34;
/** Extra ground for the notes under the seats, and extra sky for the ranges. */
const NOTES = 14;
const RANGES = 26;
/** The variable that counts ranges. Its range is lit up at the top. */
const RANGE_VARIABLE = "r";
/** Sums are never a seat, even when they are small. */
const SUMS = ["total", "left"];
/** Student, number tag and room to jump, above the tallest tower. */
const HEADROOM = PERSON.height + 26;

/** 0 for the smallest number in the row, 1 for the next one, and so on. */
function ranks(seats: readonly Student[]): Map<number, number> {
  const sorted = [...new Set(seats.map((s) => s.value))].sort((a, b) => a - b);
  return new Map(seats.map((s) => [s.id, sorted.indexOf(s.value)]));
}

export const rowScene: Scene<RowState> = {
  minSize: (state) => ({ width: state.seats.length * 24 + 12, height: state.ranges.length ? 148 : state.notes ? 138 : 130 }),

  describe(state) {
    const seats = state.seats.map((s, i) => `seat ${i + 1}: ${s.seen ? s.value : "covered"}${state.picked === i || state.partner === i ? " (picked)" : ""}${state.notes ? `, note ${state.notes[i] ?? "empty"}` : ""}`);
    const ranges = state.ranges.map(([from, to], i) => ` Range ${i + 1} is seats ${from} to ${to}${state.replies[i] === null ? "" : `, answered ${state.replies[i]}`}.`).join("");
    const wanted = state.target === null ? "" : ` The wanted number is ${state.target}.`;
    const answer = state.answer === null ? "" : ` The answer given is ${state.answer}.`;
    return `A row of ${seats.length} students. ${seats.join(", ")}.${ranges}${wanted}${answer}`;
  },

  draw(ctx, f: SceneFrame<RowState>) {
    const { width: w, height: h, moment, mood, moodTime, time, font } = f;
    const { before, after, frame, t } = moment;
    const ground = h - GROUND - (after.notes ? NOTES : 0);
    outdoors(ctx, w, h, ground, time);

    if (after.target !== null) poster(ctx, 5, "Wanted", after.target, font);
    if (after.answer !== null) poster(ctx, 5, "Answer", after.answer, font);

    const n = after.seats.length;
    const cell = Math.min(38, Math.floor((w - 8) / n));
    const left = Math.round((w - cell * n) / 2);
    const middle = (seat: number) => left + cell * seat + cell / 2;
    const towerWidth = Math.min(20, cell - 6);
    const rank = ranks(after.seats);
    const vars = Object.entries(frame?.vars ?? {}).filter(([name]) => name !== RANGE_VARIABLE || !after.ranges.length);
    const isSeat = ([name, value]: [string, number]) => value >= 1 && value <= n && !SUMS.includes(name);
    const totals = vars.filter((v) => !isSeat(v));
    const sky = after.ranges.length ? RANGES : 0;
    const headroom = HEADROOM + (totals.length ? 14 : 0) + sky;
    const slab = Math.max(4, Math.min(after.notes ? 6 : 12, Math.floor((ground - headroom) / Math.max(...rank.values(), 1))));
    const heightOf = (s: Student) => (s.seen ? slab * (rank.get(s.id)! + 1) : slab * 2);
    const focused = new Set(mood === "idle" ? frame?.focus : []);
    const p = ease(t);

    // Seat numbers, and signs that show which seat a variable points at.
    const signs = new Map<number, string[]>();
    for (const [name, value] of vars.filter(isSeat)) signs.set(value - 1, [...(signs.get(value - 1) ?? []), name]);
    totalsBar(ctx, w / 2, 9 + sky, totals, font);
    after.ranges.forEach(([from, to], k) => {
      const x = w / 2 + (k - (after.ranges.length - 1) / 2) * 38;
      const current = mood === "idle" && frame?.vars[RANGE_VARIABLE] === k + 1;
      const reply = after.replies[k];
      label(ctx, `${from} to ${to}`, x, 9, { bg: current ? "#ffe680" : "#fff6dc", color: "#1b2226", font });
      if (reply !== null) label(ctx, String(reply), x, 22, { bg: "#8be2ac", color: "#1b2226", font });
    });
    for (let i = 0; i < n; i++) {
      label(ctx, String(i + 1), middle(i), ground + 12, { color: "#fff6dc", font });
      const names = signs.get(i);
      const note = after.notes?.[i];
      if (after.notes) {
        const fresh = note !== before.notes?.[i];
        label(ctx, note == null ? "  " : String(note), middle(i), ground + 26, { bg: note == null ? "#8f6334" : fresh ? "#ffe680" : "#fff6dc", color: "#1b2226", font });
      }
      if (names) label(ctx, names.join(" "), middle(i), h - 8, { bg: "#c4a7ff", color: "#1d1633", font });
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

import type { CampusState } from "@/engine/worlds/campus";
import { box, confetti, fill, grassTile, label, leafTile, MATERIALS, materialTile, person, plankTile, poster, totalsBar } from "./art";
import type { Scene, SceneFrame } from "./types";

/** Space for variables above the map and for the queue below it. */
const TOP = 18;
const BOTTOM = 18;
/** Smallest room that fits a number and a sign. */
const CELL = 26;
/** Variables with these names hold a room, so they are shown as signs on the map. */
const ROOM_VARIABLES = ["here", "next", "room"];

export const campusScene: Scene<CampusState> = {
  minSize: (s) => ({ width: Math.max(150, s.width * CELL + 8), height: (s.walls.length / s.width) * CELL + TOP + BOTTOM }),

  describe(s) {
    const rooms = s.walls.map((wall, i) => (wall ? "wall" : `room ${i + 1}${s.doors.includes(i) ? " with a door" : ""}${s.numbers[i] === null ? "" : `: ${s.numbers[i]}`}`));
    const rows = Array.from({ length: s.walls.length / s.width }, (_, y) => rooms.slice(y * s.width, (y + 1) * s.width).join(", "));
    return `A map with ${rows.length} rows. ${rows.join(". ")}. In the queue: ${s.queue.map((i) => i + 1).join(", ") || "nothing"}.${s.answer === null ? "" : ` The answer given is ${s.answer}.`}`;
  },

  draw(ctx, f: SceneFrame<CampusState>) {
    const { width: w, height: h, moment, mood, moodTime, time, font } = f;
    const { before, after: s, frame, t } = moment;
    const rows = s.walls.length / s.width;
    const cell = Math.floor(Math.min((w - 8) / s.width, (h - TOP - BOTTOM) / rows, 40));
    const left = Math.round((w - cell * s.width) / 2);
    const top = Math.round(TOP + (h - TOP - BOTTOM - cell * rows) / 2);
    const at = (i: number) => ({ x: left + (i % s.width) * cell, y: top + Math.floor(i / s.width) * cell });
    const focus = new Set(mood === "idle" ? frame?.focus : []);

    fill(ctx, grassTile(), 0, 0, w, 16);
    for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) ctx.drawImage(grassTile(), 0, 0, 16, 5, x, y, 16, 16);
    box(ctx, left - 2, top - 2, cell * s.width + 4, cell * rows + 4, "#1d2a2e");

    const signs = new Map<number, string[]>();
    const totals: [string, number][] = [];
    for (const [name, value] of Object.entries(frame?.vars ?? {})) {
      if (!ROOM_VARIABLES.includes(name)) totals.push([name, value]);
      else if (value >= 1 && value <= s.walls.length) signs.set(value - 1, [...(signs.get(value - 1) ?? []), name]);
    }

    s.walls.forEach((wall, i) => {
      const { x, y } = at(i);
      const inner = cell - 1;
      if (wall) {
        // Hedges stand a little higher than the floor.
        fill(ctx, leafTile(), x, y, inner, inner);
        box(ctx, x, y, inner, 2, "#7ddc62");
        box(ctx, x, y + inner - 3, inner, 3, "rgba(0,0,0,.35)");
        return;
      }
      const number = s.numbers[i];
      const lit = number !== null;
      fill(ctx, plankTile(), x, y, inner, inner);
      // Rooms stay dark until they have a number. The light comes on with a short flash.
      if (!lit) box(ctx, x, y, inner, inner, "rgba(18,24,58,.72)");
      else if (before.numbers[i] === null) box(ctx, x, y, inner, inner, `rgba(255,243,168,${0.9 - 0.65 * t})`);
      else box(ctx, x, y, inner, inner, "rgba(255,220,74,.25)");
      if (s.doors.includes(i)) {
        box(ctx, x + inner - 8, y + inner - 10, 7, 10, "#1d2a2e");
        fill(ctx, materialTile(3), x + inner - 7, y + inner - 9, 5, 9);
        box(ctx, x + inner - 4, y + inner - 5, 1, 1, MATERIALS[6].top);
      }
      const bad = mood === "fail" && f.bad.includes(i);
      const waiting = s.queue.includes(i);
      const color = bad ? "#ff5a4a" : focus.has(i) ? "#fff3a8" : waiting ? "#83dce7" : null;
      if (color) {
        box(ctx, x, y, inner, 2, color);
        box(ctx, x, y + inner - 2, inner, 2, color);
        box(ctx, x, y, 2, inner, color);
        box(ctx, x + inner - 2, y, 2, inner, color);
      }
    });

    // Someone stands in the room that was taken from the queue, if there is space.
    const standing = cell >= 36 ? s.at : null;
    if (standing !== null) {
      const { x, y } = at(standing);
      person(ctx, 3, x + cell * 0.28, y + cell - 2, mood === "win" ? "happy" : "calm");
    }
    s.walls.forEach((wall, i) => {
      if (wall) return;
      const { x, y } = at(i);
      const number = s.numbers[i];
      const wave = mood === "win" && number !== null ? Math.abs(Math.sin((moodTime * 1.4 - number * 0.15) * Math.PI)) * 3 : 0;
      const bad = mood === "fail" && f.bad.includes(i);
      // An empty room shows its own number, faintly. That's how the queue below names it.
      if (number === null) label(ctx, String(i + 1), x + cell / 2, y + cell * 0.62, { color: "#aab6e8", font });
      else label(ctx, String(number), x + cell * (i === standing ? 0.7 : 0.5), y + cell * 0.62 - wave, { bg: bad ? "#ff8f7d" : "#ffffff", color: "#1b2226", font });
      const names = signs.get(i);
      if (names && mood === "idle") label(ctx, names[names.length - 1], x + cell / 2, y + 4, { bg: "#c4a7ff", color: "#1d1633", font });
    });

    totalsBar(ctx, w / 2, 9, totals, font);
    if (s.answer !== null) poster(ctx, 5, "Answer", s.answer, font);

    box(ctx, 0, h - 14, w, 14, "#1d2a2e");
    label(ctx, "Queue", 17, h - 7, { color: "#83dce7", font });
    const fits = Math.floor((w - 50) / 17);
    s.queue.slice(0, fits).forEach((i, k) => label(ctx, String(i + 1), 44 + k * 17, h - 7, { bg: k === 0 ? "#ffe680" : "#83dce7", color: "#1b2226", font }));
    if (s.queue.length > fits) label(ctx, "…", w - 6, h - 7, { color: "#ffffff", font });
    if (mood === "win") confetti(ctx, w, h, time === 0 ? 9 : moodTime);
  },
};

import type { CityState } from "@/engine/worlds/city";
import { box, confetti, fill, grassTile, label, MATERIALS, materialTile, person, plankTile, totalsBar } from "./art";
import type { Scene, SceneFrame } from "./types";

/** Space for variables above the city and for the open places below it. */
const TOP = 34;
const BOTTOM = 38;
const SIDE = 22;
/** Variables with these names hold a place, so they are shown as signs on the map. */
const PLACE_VARIABLES = ["here", "next"];

/** A road made of square stones, so it stays blocky at every angle. */
function path(ctx: CanvasRenderingContext2D, a: Spot, b: Spot, size: number, color: string) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2);
  for (let i = 0; i <= n; i++) box(ctx, a.x + ((b.x - a.x) * i) / n - size / 2, a.y + ((b.y - a.y) * i) / n - size / 2, size, size, color);
}

interface Spot {
  x: number;
  y: number;
}

/** Open places, nearest first: what a priority queue would hold. */
const openPlaces = (s: CityState) =>
  s.distances.flatMap((d, i) => (d !== null && !s.done[i] ? [{ i, d }] : [])).sort((a, b) => a.d - b.d || a.i - b.i);

export const cityScene: Scene<CityState> = {
  minSize: () => ({ width: 206, height: 148 }),

  describe(s) {
    const places = s.places.map((_, i) => `place ${i + 1}${s.target === i ? " with the flag" : ""}: ${s.distances[i] ?? "no distance"}${s.done[i] ? ", taken" : ""}`);
    const roads = s.roads.map(([a, b, length]) => `${a} to ${b} is ${length}`);
    const walk = s.walk.length > 1 ? ` The walk so far: ${s.walk.map((i) => i + 1).join(", ")}.` : "";
    return `A city with ${s.places.length} places. ${places.join("; ")}. Roads: ${roads.join(", ")}.${walk}${s.answer === null ? "" : ` The answer given is ${s.answer}.`}`;
  },

  draw(ctx, f: SceneFrame<CityState>) {
    const { width: w, height: h, moment, mood, moodTime, font } = f;
    const { before, after: s, frame, t } = moment;
    const wide = Math.max(1, ...s.places.map(([x]) => x));
    const high = Math.max(1, ...s.places.map(([, y]) => y));
    const spots = s.places.map(([x, y]) => ({
      x: Math.round(SIDE + (x / wide) * (w - 2 * SIDE)),
      y: Math.round(TOP + (y / high) * (h - TOP - BOTTOM)),
    }));
    const focus = new Set(mood === "idle" ? frame?.focus : []);

    for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) ctx.drawImage(grassTile(), 0, 0, 16, 5, x, y, 16, 16);

    const walked = (a: number, b: number) => s.walk.some((p, k) => k > 0 && ((p === a && s.walk[k - 1] === b) || (p === b && s.walk[k - 1] === a)));
    for (const [a, b] of s.roads) path(ctx, spots[a - 1], spots[b - 1], 9, "#4a3a28");
    for (const [a, b] of s.roads) {
      const both = focus.has(a - 1) && focus.has(b - 1);
      path(ctx, spots[a - 1], spots[b - 1], 6, both ? "#fff3a8" : walked(a - 1, b - 1) ? "#ffb347" : "#d9c08d");
    }
    for (const [a, b, length] of s.roads) {
      const [p, q] = [spots[a - 1], spots[b - 1]];
      label(ctx, String(length), (p.x + q.x) / 2, (p.y + q.y) / 2, { bg: "#e9dcc0", color: "#1b2226", font });
    }

    const signs = new Map<number, string>();
    const totals: [string, number][] = [];
    for (const [name, value] of Object.entries(frame?.vars ?? {})) {
      if (!PLACE_VARIABLES.includes(name)) totals.push([name, value]);
      else if (value >= 1 && value <= s.places.length) signs.set(value - 1, name);
    }

    spots.forEach(({ x, y }, i) => {
      const bad = mood === "fail" && f.bad.includes(i);
      const d = s.distances[i];
      const open = d !== null && !s.done[i];
      const edge = bad ? "#ff5a4a" : focus.has(i) ? "#fff3a8" : open ? "#83dce7" : "#1d2a2e";
      box(ctx, x - 13, y - 11, 26, 22, edge);
      // Taken places get a colored roof. The others are still plain wood.
      fill(ctx, plankTile(), x - 11, y - 9, 22, 18);
      if (s.done[i]) {
        fill(ctx, materialTile(i % MATERIALS.length), x - 11, y - 9, 22, 18);
        box(ctx, x - 11, y - 9, 22, 1, MATERIALS[i % MATERIALS.length].top);
      }
      label(ctx, String(i + 1), x, y, { color: "#ffffff", font });
      if (s.target === i) {
        box(ctx, x + 9, y - 24, 1, 15, "#1d2a2e");
        box(ctx, x + 10, y - 24, 8, 6, "#ff5a4a");
      }
      const wave = mood === "win" ? Math.abs(Math.sin((moodTime * 1.4 - i * 0.15) * Math.PI)) * 3 : 0;
      if (d !== null) {
        const fresh = d !== before.distances[i] && t < 1;
        label(ctx, String(d), x, y + 14 - wave, { bg: bad ? "#ff8f7d" : fresh ? "#ffe680" : "#ffffff", color: "#1b2226", font });
      }
    });

    // Whoever walks back stands at the end of the walk. Otherwise, at the place taken last.
    const stands = s.walk.length > 1 ? s.walk.at(-1)! : s.at;
    if (stands !== null) person(ctx, 3, spots[stands].x - 18, spots[stands].y + 10, mood === "win" ? "happy" : "calm");
    if (mood === "idle") for (const [i, name] of signs) label(ctx, name, spots[i].x, spots[i].y - 14, { bg: "#c4a7ff", color: "#1d1633", font });

    totalsBar(ctx, w / 2, 9, totals, font);

    box(ctx, 0, h - 14, w, 14, "#1d2a2e");
    label(ctx, "Open", 16, h - 7, { color: "#83dce7", font });
    openPlaces(s).forEach(({ i }, k) => label(ctx, String(i + 1), 42 + k * 17, h - 7, { bg: k === 0 ? "#ffe680" : "#83dce7", color: "#1b2226", font }));
    if (s.answer !== null) {
      label(ctx, "Answer", w - 46, h - 7, { color: "#8be2ac", font });
      label(ctx, String(s.answer), w - 14, h - 7, { bg: "#8be2ac", color: "#1b2226", font });
    }
    if (mood === "win") confetti(ctx, w, h, moodTime);
  },
};

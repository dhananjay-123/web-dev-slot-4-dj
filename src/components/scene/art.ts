/** Original pixel art, made in code: nothing to download and nothing to license. */

type Ctx = CanvasRenderingContext2D;

export const TILE = 16;

export function box(ctx: Ctx, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Repeatable random numbers, so textures look the same on every visit. */
function random(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

interface Material {
  base: string[];
  /** Color of the lit top edge. */
  top: string;
  /** Gems or ore flecks: light, main and dark shade. */
  gem?: [string, string, string];
}

/** From plain to precious: taller towers are made of better stuff. */
export const MATERIALS: Material[] = [
  { base: ["#9b6a43", "#8a5c38", "#a97850", "#7b4f2f"], top: "#c08c5f" },
  { base: ["#c89b5c", "#bb8d4e", "#d3a768", "#a97c41"], top: "#ecc78a" },
  { base: ["#9aa3a8", "#8c959b", "#a8b1b6", "#7e878d"], top: "#cdd5d9" },
  { base: ["#d9694a", "#c95b3e", "#e67a59", "#b34c32"], top: "#ff9d7d" },
  { base: ["#8f989e", "#838c92", "#9ca5ab", "#767f85"], top: "#c3ccd1", gem: ["#ffd9b8", "#f0a673", "#c0723f"] },
  { base: ["#8f989e", "#838c92", "#9ca5ab", "#767f85"], top: "#c3ccd1", gem: ["#a5ffc0", "#2fd468", "#16993f"] },
  { base: ["#f8cf3c", "#efc02a", "#ffdf63", "#dba91a"], top: "#fff2a3" },
  { base: ["#a873f0", "#9860e4", "#b98af8", "#824acb"], top: "#dcc0ff" },
  { base: ["#52dfe0", "#3bcfd4", "#7cf0ee", "#27b3bd"], top: "#c9fffb" },
];

const tiles = new Map<string, HTMLCanvasElement>();

function tile(key: string, paint: (ctx: Ctx, rnd: () => number) => void, seed: number): HTMLCanvasElement {
  let c = tiles.get(key);
  if (!c) {
    c = document.createElement("canvas");
    c.width = c.height = TILE;
    paint(c.getContext("2d")!, random(seed));
    tiles.set(key, c);
  }
  return c;
}

function speckle(ctx: Ctx, rnd: () => number, colors: string[]) {
  for (let y = 0; y < TILE; y += 2) {
    for (let x = 0; x < TILE; x += 2) box(ctx, x, y, 2, 2, colors[Math.floor(rnd() * colors.length)]);
  }
}

export function materialTile(i: number): HTMLCanvasElement {
  const m = MATERIALS[i % MATERIALS.length];
  return tile(`m${i}`, (ctx, rnd) => {
    speckle(ctx, rnd, m.base);
    if (m.gem) {
      for (const [x, y] of [[2, 3], [9, 2], [5, 9], [11, 10]]) {
        box(ctx, x, y, 4, 3, m.gem[1]);
        box(ctx, x, y, 2, 1, m.gem[0]);
        box(ctx, x + 2, y + 2, 2, 1, m.gem[2]);
      }
    }
  }, 31 + i * 17);
}

export const mysteryTile = () =>
  tile("mystery", (ctx, rnd) => speckle(ctx, rnd, ["#3b2f63", "#443872", "#332857", "#4d4080"]), 5);

const dirtTile = () => tile("dirt", (ctx, rnd) => speckle(ctx, rnd, MATERIALS[0].base), 7);

export const grassTile = () =>
  tile("grass", (ctx, rnd) => {
    speckle(ctx, rnd, MATERIALS[0].base);
    for (let x = 0; x < TILE; x += 2) {
      const drop = 4 + Math.floor(rnd() * 3) * 2;
      for (let y = 0; y < drop; y += 2) box(ctx, x, y, 2, 2, ["#62c93e", "#55b934", "#74d94e"][Math.floor(rnd() * 3)]);
    }
    box(ctx, 0, 0, TILE, 1, "#97ee6b");
  }, 12);

export const leafTile = () => tile("leaf", (ctx, rnd) => speckle(ctx, rnd, ["#3fa535", "#368f2e", "#4db941", "#2c7c27"]), 9);

export function fill(ctx: Ctx, img: HTMLCanvasElement, x: number, y: number, w: number, h: number) {
  for (let dy = 0; dy < h; dy += TILE) {
    for (let dx = 0; dx < w; dx += TILE) {
      const tw = Math.min(TILE, w - dx);
      const th = Math.min(TILE, h - dy);
      ctx.drawImage(img, 0, 0, tw, th, Math.round(x + dx), Math.round(y + dy), tw, th);
    }
  }
}

/** Wooden boards, for counters and floors. */
export const plankTile = () =>
  tile("plank", (ctx, rnd) => {
    speckle(ctx, rnd, ["#b98a52", "#c2935a", "#b08049", "#bb8d55"]);
    for (const y of [0, 8]) box(ctx, 0, y, TILE, 1, "#8f6334");
    box(ctx, 5, 1, 1, 7, "#8f6334");
    box(ctx, 12, 9, 1, 7, "#8f6334");
  }, 21);

// ---------- Scenery ----------

const SKY = ["#3d9bff", "#55aaff", "#70baff", "#8ecbff", "#afdcff"];

function cloud(ctx: Ctx, x: number, y: number) {
  box(ctx, x + 6, y, 16, 4, "#ffffff");
  box(ctx, x, y + 4, 30, 5, "#ffffff");
  box(ctx, x, y + 8, 30, 1, "#d8ecff");
}

function tree(ctx: Ctx, x: number, ground: number) {
  box(ctx, x + 9, ground - 16, 6, 16, "#7a4c2a");
  box(ctx, x + 9, ground - 16, 2, 16, "#91602f");
  fill(ctx, leafTile(), x, ground - 32, 24, 18);
  fill(ctx, leafTile(), x + 4, ground - 40, 16, 8);
  box(ctx, x + 4, ground - 40, 16, 1, "#7ddc62");
}

export function outdoors(ctx: Ctx, w: number, h: number, ground: number, time: number) {
  const band = Math.ceil(ground / SKY.length);
  SKY.forEach((c, i) => box(ctx, 0, i * band, w, band, c));
  box(ctx, w - 25, 7, 14, 14, "#fff0a0");
  box(ctx, w - 23, 9, 10, 10, "#ffdc4a");
  const lap = w + 40;
  cloud(ctx, ((time * 2.2 + 10) % lap) - 34, 8);
  cloud(ctx, ((time * 1.5 + lap * 0.55) % lap) - 34, 20);
  for (let x = 0; x < w; x += 8) {
    const a = 13 + Math.round(6 * Math.sin(x / 19) + 4 * Math.sin(x / 7.3));
    box(ctx, x, ground - a - 8, 8, a + 8, "#7cc7a4");
  }
  for (let x = 0; x < w; x += 8) {
    const a = 7 + Math.round(4 * Math.sin(x / 13 + 2) + 2 * Math.sin(x / 5));
    box(ctx, x, ground - a, 8, a, "#58b06f");
  }
  // Trees only where they can't crowd the action.
  if (w > 230) {
    tree(ctx, 4, ground);
    tree(ctx, w - 30, ground);
  }
  fill(ctx, dirtTile(), 0, ground + TILE, w, h - ground - TILE);
  fill(ctx, grassTile(), 0, ground, w, TILE);
}

// ---------- Things in the scene ----------

export function tower(ctx: Ctx, img: HTMLCanvasElement, top: string, x: number, ground: number, w: number, h: number, slab: number) {
  const y = ground - h;
  box(ctx, x - 1, y - 1, w + 2, h + 1, "#1d2a2e");
  fill(ctx, img, x, y, w, h);
  for (let s = slab; s < h; s += slab) box(ctx, x, ground - s, w, 1, "rgba(0,0,0,.28)");
  box(ctx, x, y, w, 2, top);
  box(ctx, x + w - 2, y + 2, 2, h - 2, "rgba(0,0,0,.18)");
}

interface Look {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  hat?: string;
}

const LOOKS: Look[] = [
  { skin: "#f0c39a", hair: "#4a2c17", shirt: "#ff6b4a", pants: "#33406b" },
  { skin: "#a8714d", hair: "#1a1512", shirt: "#ffc93c", pants: "#444b52", hat: "#2f6be0" },
  { skin: "#e8b58e", hair: "#d8a03a", shirt: "#9860e4", pants: "#2e4e3a" },
  { skin: "#7a4e34", hair: "#14110f", shirt: "#26c6b0", pants: "#4b3b2c", hat: "#ff8a3d" },
  { skin: "#f5d0b0", hair: "#a3431f", shirt: "#ff5fa2", pants: "#2d3d6b" },
  { skin: "#c48a62", hair: "#2a1a10", shirt: "#4caf3d", pants: "#55413a" },
  { skin: "#e9bf9a", hair: "#6b6f78", shirt: "#3d9bff", pants: "#3a3a52", hat: "#e8433f" },
  { skin: "#8f5f41", hair: "#2b1b12", shirt: "#f4f1df", pants: "#6b3f2a" },
  { skin: "#f2c7a5", hair: "#e0b64c", shirt: "#e8433f", pants: "#2b3a42" },
];

export type Face = "calm" | "happy" | "worried";
export const PERSON = { width: 12, height: 22 };

/** A blocky student. `x` is the middle, `y` is where the feet stand. */
export function person(ctx: Ctx, id: number, x: number, y: number, face: Face, swing = 0) {
  const l = LOOKS[id % LOOKS.length];
  const left = Math.round(x) - 6;
  const top = Math.round(y) - PERSON.height;
  const step = Math.round(swing * 2);
  // Outline
  box(ctx, left + 1, top - 1, 10, 10, "#1d2a2e");
  box(ctx, left - 1, top + 8, 14, 9, "#1d2a2e");
  box(ctx, left + 1, top + 15, 10, 7, "#1d2a2e");
  // Legs, body, arms
  box(ctx, left + 2, top + 15, 4, 7 - Math.max(0, step), l.pants);
  box(ctx, left + 6, top + 15, 4, 7 - Math.max(0, -step), l.pants);
  box(ctx, left + 6, top + 15, 1, 6, "rgba(0,0,0,.25)");
  box(ctx, left + 2, top + 8, 8, 8, l.shirt);
  box(ctx, left + 2, top + 8, 8, 1, "rgba(255,255,255,.35)");
  const lift = face === "happy" ? -4 : 0;
  for (const ax of [left, left + 10]) {
    box(ctx, ax, top + 9 + lift, 2, 4, l.shirt);
    box(ctx, ax, top + (lift ? 3 : 13), 2, 2, l.skin);
  }
  // Head
  box(ctx, left + 2, top, 8, 8, l.skin);
  box(ctx, left + 2, top, 8, 2, l.hair);
  box(ctx, left + 2, top + 2, 1, 2, l.hair);
  box(ctx, left + 9, top + 2, 1, 2, l.hair);
  if (l.hat) {
    box(ctx, left + 2, top - 1, 8, 3, l.hat);
    box(ctx, left + 1, top + 1, 5, 1, l.hat);
  }
  box(ctx, left + 4, top + 4, 1, face === "happy" ? 1 : 2, "#1b1b1b");
  box(ctx, left + 7, top + 4, 1, face === "happy" ? 1 : 2, "#1b1b1b");
  if (face === "worried") box(ctx, left + 5, top + 6, 2, 2, "#7a2f1d");
  else box(ctx, left + 5, top + 6, 2, 1, face === "happy" ? "#fff" : "#8a4b3a");
}

/** Our own digits: pixel fonts tend to make 5 look like S and 2 look like Z. */
const DIGITS = [
  "01101001100110011001100101100000", "00100110001000100010001001110000", "01101001000100100100100011110000",
  "11100001000101100001000111100000", "10011001100111110001000100010000", "11111000111000010001100101100000",
  "01101000111010011001100101100000", "11110001000100100010010001000000", "01101001100101101001100101100000",
  "01101001100101110001000101100000",
];

function digits(ctx: Ctx, text: string, x: number, y: number, color: string) {
  const left = Math.round(x - (text.length * 5 - 1) / 2);
  ctx.fillStyle = color;
  [...text].forEach((d, k) => {
    [...DIGITS[Number(d)]].forEach((bit, i) => {
      if (bit === "1") ctx.fillRect(left + k * 5 + (i % 4), Math.round(y) - 3 + (i >> 2), 1, 1);
    });
  });
}

export function label(ctx: Ctx, text: string, x: number, y: number, { bg, color, font }: { bg?: string; color: string; font: string }) {
  const isNumber = /^\d+$/.test(text);
  ctx.font = `700 8px ${font}`;
  if (bg) {
    const w = Math.max(13, isNumber ? text.length * 5 + 6 : Math.ceil(ctx.measureText(text).width) + 5);
    const left = Math.round(x - w / 2);
    box(ctx, left - 1, y - 6, w + 2, 12, "#1d2a2e");
    box(ctx, left, y - 5, w, 10, bg);
    box(ctx, left, y - 5, w, 1, "rgba(255,255,255,.6)");
  }
  if (isNumber) return digits(ctx, text, x, y, color);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text, Math.round(x), y + 0.5);
}

// ---------- Shared by all scenes ----------

const CONFETTI = ["#ff9c7d", "#f6d17d", "#8be2ac", "#83dce7", "#c4a7ff", "#ffffff"];

export const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Values of variables, centered at `x`. */
export function totalsBar(ctx: Ctx, x: number, y: number, totals: [string, number][], font: string) {
  totals.forEach(([name, value], k) => {
    const at = x + (k - (totals.length - 1) / 2) * 56;
    label(ctx, name, at - 11, y, { bg: "#c4a7ff", color: "#1d1633", font });
    label(ctx, String(value), at + 15, y, { bg: "#ffffff", color: "#1b2226", font });
  });
}

export function poster(ctx: Ctx, x: number, title: string, target: number, font: string) {
  box(ctx, x, 5, 44, 28, "#1d2a2e");
  box(ctx, x + 1, 6, 42, 26, "#e8c98f");
  box(ctx, x + 1, 6, 42, 1, "#fff0cc");
  label(ctx, title, x + 22, 13, { color: "#5a3414", font });
  label(ctx, String(target), x + 22, 24, { bg: "#ffffff", color: "#1b2226", font });
}

export function arrow(ctx: Ctx, x: number, y: number) {
  box(ctx, x - 3, y - 6, 6, 5, "#1d2a2e");
  box(ctx, x - 5, y - 2, 10, 3, "#1d2a2e");
  box(ctx, x - 3, y, 6, 3, "#1d2a2e");
  box(ctx, x - 2, y - 5, 4, 5, "#f6d17d");
  box(ctx, x - 4, y - 1, 8, 1, "#f6d17d");
  box(ctx, x - 2, y, 4, 2, "#f6d17d");
}

export function dust(ctx: Ctx, x: number, y: number, time: number) {
  if (time > 0.8) return;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI;
    const d = 6 + time * 26;
    const size = Math.max(1, Math.round(4 - time * 4));
    box(ctx, x + Math.cos(a) * d, y - Math.sin(a) * d * 0.7, size, size, i % 2 ? "#d9cdb8" : "#a08c74");
  }
}

export function confetti(ctx: Ctx, w: number, h: number, time: number) {
  if (time > 4) return;
  for (let i = 0; i < 46; i++) {
    const x = (i * 53.7) % w;
    const y = -10 - ((i * 29) % 60) + time * (42 + (i % 5) * 9);
    if (y < h) box(ctx, x + Math.sin(time * 3 + i) * 4, y, 3, 3, CONFETTI[i % CONFETTI.length]);
  }
}

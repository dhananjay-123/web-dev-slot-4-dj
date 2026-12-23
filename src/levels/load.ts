import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { cache } from "react";
import { type LevelFile, levelSchema, packSchema } from "./schema";
import type { Level, Pack } from "./types";

/**
 * Reads the level files while the site is being built. Server only.
 *
 *   src/levels/packs/<order>-<pack>/pack.json
 *   src/levels/packs/<order>-<pack>/<order>-<slug>.json
 */
const ROOT = path.join(process.cwd(), "src/levels/packs");

export interface LoadedLevel {
  slug: string;
  number: number;
  file: LevelFile;
}

export interface LoadedPack {
  id: string;
  title: string;
  blurb: string;
  levels: LoadedLevel[];
}

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, "utf8"));
}

const unordered = (name: string) => name.replace(/^\d+-/, "").replace(/\.json$/, "");

export const loadPacks = cache((): LoadedPack[] => {
  let number = 0;
  const seen = new Set<string>();
  return readdirSync(ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
    .map((dir) => {
      const folder = path.join(ROOT, dir);
      const levels = readdirSync(folder)
        .filter((f) => /^\d+-.+\.json$/.test(f))
        .sort()
        .map((f) => {
          const slug = unordered(f);
          if (seen.has(slug)) throw new Error(`Two levels are called "${slug}".`);
          seen.add(slug);
          const parsed = levelSchema.safeParse(readJson(path.join(folder, f)));
          if (!parsed.success) throw new Error(`${dir}/${f} is not valid:\n${parsed.error.message}`);
          return { slug, number: ++number, file: parsed.data };
        });
      return { id: unordered(dir), ...packSchema.parse(readJson(path.join(folder, "pack.json"))), levels };
    });
});

export function getPacks(): Pack[] {
  return loadPacks().map((p) => ({
    ...p,
    levels: p.levels.map(({ slug, number, file }) => ({ slug, number, title: file.title, concept: file.concept, difficulty: file.difficulty })),
  }));
}

export function getLevel(slug: string): Level | null {
  const all = loadPacks().flatMap((p) => p.levels);
  const i = all.findIndex((l) => l.slug === slug);
  if (i < 0) return null;
  const { solution: _answer, ...rest } = all[i].file;
  void _answer;
  return { ...rest, slug, number: all[i].number, next: all[i + 1]?.slug ?? null };
}

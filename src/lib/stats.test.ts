import { describe, expect, it } from "vitest";
import type { LevelSummary } from "@/levels/types";
import { BREAKS, isDue, type Review, schedule, strength } from "./review";
import { addDays, badges, calendar, dayKey, streak, summarize, title } from "./stats";

const levels: LevelSummary[] = [
  { slug: "a", number: 1, title: "A", concept: "x", difficulty: "easy" },
  { slug: "b", number: 2, title: "B", concept: "x", difficulty: "hard" },
];

describe("days", () => {
  it("uses the player's own calendar", () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });

  it("crosses months, years and leap days", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
  });

  it("keeps a streak alive until the end of today", () => {
    const days = { "2026-12-20": 1, "2026-12-21": 2, "2026-12-22": 1, "2026-12-10": 1 };
    expect(streak(days, "2026-12-22")).toEqual({ now: 3, best: 3 });
    expect(streak(days, "2026-12-23")).toEqual({ now: 3, best: 3 });
    expect(streak(days, "2026-12-24")).toEqual({ now: 0, best: 3 });
    expect(streak({}, "2026-12-24")).toEqual({ now: 0, best: 0 });
  });

  it("lays out whole weeks that end today", () => {
    const weeks = calendar({ "2026-12-23": 5 }, "2026-12-23", 3);
    expect(weeks.map((w) => w.length)).toEqual([7, 7, 3]);
    expect(weeks[2]).toEqual([
      { date: "2026-12-21", count: 0, level: 0 }, { date: "2026-12-22", count: 0, level: 0 }, { date: "2026-12-23", count: 5, level: 2 },
    ]);
  });
});

describe("summary", () => {
  it("weighs stars by difficulty and ignores levels that no longer exist", () => {
    const solves = [{ slug: "a", stars: 2 }, { slug: "b", stars: 3 }, { slug: "gone", stars: 3 }];
    expect(summarize(solves, levels)).toEqual({
      points: 110, stars: 5, solved: 2,
      byDifficulty: { easy: { solved: 1, total: 1 }, medium: { solved: 0, total: 0 }, hard: { solved: 1, total: 1 } },
    });
  });

  it("names titles and what comes next", () => {
    expect(title(0)).toEqual({ name: "Newcomer", next: { name: "Block Stacker", at: 30 } });
    expect(title(5000)).toEqual({ name: "Algorithm Master", next: undefined });
  });

  it("gives badges", () => {
    const none = badges(summarize([], levels), 0, levels, []);
    expect(none.some((b) => b.earned)).toBe(false);
    const solves = [{ slug: "a", stars: 3 }, { slug: "b", stars: 3 }];
    const all = badges(summarize(solves, levels), 7, levels, solves).filter((b) => !b.earned);
    expect(all.map((b) => b.name)).toEqual(["Bubble trouble", "Tray tower", "Explorer", "Navigator"]);
  });
});

describe("revision", () => {
  const today = "2026-12-23";

  it("brings a new level back tomorrow", () => {
    expect(schedule(undefined, "solved", today)).toEqual({ step: 0, due: "2026-12-24" });
  });

  it("waits longer each time it is remembered", () => {
    let r: Review = schedule(undefined, "solved", today);
    const waits: number[] = [];
    for (let k = 0; k < 7; k++) {
      const day = r.due;
      r = schedule(r, "remembered", day);
      waits.push((Date.parse(r.due) - Date.parse(day)) / 86400000);
    }
    expect(waits).toEqual([3, 7, 16, 35, 90, 90, 90]);
    expect(BREAKS).toHaveLength(6);
  });

  it("only counts a repeat when it is due and done from memory", () => {
    const r = { step: 2, due: "2026-12-25" };
    expect(schedule(r, "remembered", today)).toBe(r);
    expect(schedule({ step: 2, due: today }, "solved", today)).toEqual({ step: 2, due: today });
  });

  it("starts again after forgetting", () => {
    expect(schedule({ step: 4, due: today }, "forgot", today)).toEqual({ step: 0, due: "2026-12-24" });
  });

  it("shows how firmly it sits", () => {
    expect(strength(undefined, today)).toBe(0);
    expect(strength({ step: 0, due: "2026-12-24" }, today)).toBe(1);
    expect(strength({ step: 5, due: "2027-01-24" }, today)).toBe(4);
    expect(strength({ step: 2, due: today }, today)).toBe(2);
    expect(isDue({ step: 0, due: today }, today)).toBe(true);
    expect(isDue(undefined, today)).toBe(false);
  });
});

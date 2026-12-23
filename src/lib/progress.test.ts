import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getStars, loadWork, parseStars, saveStars, saveWork } from "./progress";

const store = new Map<string, string>();

beforeEach(() => {
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
});
afterEach(() => {
  store.clear();
  vi.unstubAllGlobals();
});

describe("progress", () => {
  it("keeps the best star count", () => {
    saveStars("a", 2);
    saveStars("a", 1);
    saveStars("b", 3);
    expect(getStars()).toEqual({ a: 2, b: 3 });
    expect(getStars()).toBe(getStars());
  });

  it.each(["", "not json", "[]", "null", '{"a":99,"b":"x","c":0}'])("ignores damaged data: %s", (raw) => {
    expect(parseStars(raw)).toEqual({});
  });

  it("saves and clears work", () => {
    const work = { blocks: { languageVersion: 0, blocks: [] } };
    saveWork("a", work);
    expect(loadWork("a")).toEqual(work);
    saveWork("a", null);
    expect(loadWork("a")).toBeNull();
  });

  it("keeps working when storage is blocked", () => {
    const blocked = () => { throw new Error("blocked"); };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
    expect(() => saveStars("a", 3)).not.toThrow();
    expect(loadWork("a")).toBeNull();
  });
});

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { toWorkspace } from "../src/blocks/convert";
import type { Program } from "../src/engine/ast";

const PACKS = path.join(__dirname, "../src/levels/packs");
const files = readdirSync(PACKS, { recursive: true, encoding: "utf8" }).filter((f) => /\d+-[\w-]+\.json$/.test(f));
const levels = files.map((f) => ({
  slug: path.basename(f, ".json").replace(/^\d+-/, ""),
  solution: JSON.parse(readFileSync(path.join(PACKS, f), "utf8")).solution as Program,
}));

/** Opens a level with blocks already in place. */
async function open(page: Page, slug: string, program?: Program) {
  if (program) {
    await page.addInitScript(([key, work]) => localStorage.setItem(key, work), [`algoblocks:v1:work::${slug}`, JSON.stringify(toWorkspace(program))]);
  }
  await page.goto(`/play/${slug}`);
  await expect(page.locator(".blocklyFlyout").first()).toBeVisible();
}

const toolboxBlock = (page: Page, text: string) =>
  page.locator(".blocklyFlyout .blocklyDraggable").filter({ hasText: text }).first().locator(".blocklyText").first();
const run = (page: Page) => page.getByRole("button", { name: "Run", exact: true }).click();
/** Jumps to the end instead of waiting for the animation. */
const skip = (page: Page) => page.getByLabel("Move through the run").press("End");

let problems: string[];
test.beforeEach(({ page }) => {
  problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
});
test.afterEach(() => expect(problems).toEqual([]));

test("a new player can win level 1 by tapping", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Play level 1" }).click();
  await toolboxBlock(page, "swap").click();
  await run(page);
  await expect(page.getByText("Level done!")).toBeVisible();
  await page.getByRole("link", { name: "Next level" }).click();
  await expect(page.getByRole("heading", { name: "Only if needed" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Trading places/ }).getByRole("img", { name: "3 of 3 stars" })).toBeVisible();
});

test("tapping builds a nested program", async ({ page }) => {
  await open(page, "only-if-needed", []);
  await toolboxBlock(page, "if").click();
  await toolboxBlock(page, "> seat").click();
  await toolboxBlock(page, "swap").click();
  await page.getByRole("button", { name: "Show as code" }).click();
  await page.getByRole("button", { name: "Python" }).click();
  await expect(page.locator("pre")).toHaveText("if bigger(1, 2):\n    swap(1, 2)");
});

test("blocks can be dragged from the toolbox", async ({ page }) => {
  await open(page, "trading-places");
  const block = page.locator(".blocklyFlyout .blocklyDraggable").first();
  const from = (await block.boundingBox())!;
  const start = (await page.locator(".blocklyBlockCanvas .blocklyDraggable", { hasText: "when I press Run" }).last().boundingBox())!;
  // Hold the block near its left edge and drop it just under the start block.
  await page.mouse.move(from.x + 5, from.y + 22);
  await page.mouse.down();
  await page.mouse.move(start.x + 60, start.y + start.height + 60, { steps: 10 });
  await page.mouse.move(start.x + 18, start.y + start.height + 32, { steps: 6 });
  await page.mouse.up();
  await run(page);
  await expect(page.getByText("Level done!")).toBeVisible();
});

for (const { slug, solution } of levels) {
  test(`${slug} can be won in the real editor`, async ({ page }) => {
    await open(page, slug, solution);
    await run(page);
    await skip(page);
    await expect(page.getByText("Level done!")).toBeVisible();
    await expect(page.getByRole("status").getByRole("img", { name: "3 of 3 stars" })).toBeVisible();
  });
}

test("an answer that fails a secret row can be watched", async ({ page }) => {
  await open(page, "only-if-needed", [{ do: "call", call: "swap", args: [1, 2] }]);
  await run(page);
  await expect(page.getByText("This row works!")).toBeVisible();
  await page.getByRole("button", { name: "Watch secret row 1" }).click();
  await expect(page.getByText("Not in order yet: 6 is before 2.")).toBeVisible();
});

test("an endless loop stops with an explanation", async ({ page }) => {
  await open(page, "lost-and-found", [{ do: "while", cond: { op: "==", a: 1, b: 1 }, body: [] }]);
  await run(page);
  await expect(page.getByText("This never finishes!")).toBeVisible({ timeout: 8000 });
});

test("work survives a reload, and damaged work doesn't break the level", async ({ page }) => {
  await open(page, "trading-places");
  await toolboxBlock(page, "swap").click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("algoblocks:v1:work::trading-places"))).toContain("op_swap");
  await page.reload();
  await run(page);
  await expect(page.getByText("Level done!")).toBeVisible();
  await page.evaluate(() => localStorage.setItem("algoblocks:v1:work::trading-places", '{"blocks":{"blocks":[{"type":"nope"}]}}'));
  await page.reload();
  await expect(page.locator(".blocklyBlockCanvas").getByText("when I press Run").first()).toBeVisible();
});

const blockCount = (page: Page, type: string) =>
  expect.poll(() => page.evaluate((t) => (localStorage.getItem("algoblocks:v1:work::trading-places") ?? "").split(t).length - 1, `"${type}"`));

test("the trash button deletes the last block touched", async ({ page }) => {
  await open(page, "trading-places");
  await toolboxBlock(page, "swap").click();
  await toolboxBlock(page, "swap").click();
  await blockCount(page, "op_swap").toBe(2);
  await page.getByRole("button", { name: "Delete the selected block" }).click();
  await blockCount(page, "op_swap").toBe(1);
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("starting over can be undone", async ({ page }) => {
  await open(page, "trading-places", [{ do: "call", call: "swap", args: [1, 2] }, { do: "call", call: "swap", args: [2, 1] }]);
  await page.getByRole("button", { name: "Delete the selected block" }).click();
  await page.getByRole("button", { name: "Start over", exact: true }).click();
  await blockCount(page, "op_swap").toBe(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await blockCount(page, "op_swap").toBe(2);
  await run(page);
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
});

test("Run uses a number that is still being typed", async ({ page }) => {
  await open(page, "trading-places", [{ do: "call", call: "swap", args: [1, 1] }]);
  await page.locator(".blocklyBlockCanvas .blocklyEditableField").filter({ hasText: "1" }).last().click();
  await page.locator(".blocklyHtmlInput").fill("2");
  await run(page);
  await expect(page.getByText("Level done!")).toBeVisible();
});

test("blocks survive turning the screen, even without storage", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new Error("full"); };
  });
  await open(page, "trading-places");
  await toolboxBlock(page, "swap").click();
  const size = page.viewportSize()!;
  await page.setViewportSize(size.width >= 960 ? { width: 700, height: 900 } : { width: 1200, height: 800 });
  await expect(page.locator(".blocklyFlyout").first()).toBeVisible();
  await run(page);
  await expect(page.getByText("Level done!")).toBeVisible();
});

test("a tap right before the screen turns still counts", async ({ page }) => {
  await page.addInitScript(() => {
    // Blockly reports a tap one frame later. Make frames slow, so the screen turns before that.
    const frame = window.requestAnimationFrame.bind(window);
    let slow = false;
    addEventListener("pointerdown", () => { slow = true; }, true);
    window.requestAnimationFrame = (f) => (slow ? window.setTimeout(() => frame(f), 400) : frame(f));
  });
  await open(page, "trading-places");
  await toolboxBlock(page, "swap").click();
  const size = page.viewportSize()!;
  await page.setViewportSize(size.width >= 960 ? { width: 700, height: 900 } : { width: 1200, height: 800 });
  await blockCount(page, "op_swap").toBe(1);
  await run(page);
  await expect(page.getByText("Level done!")).toBeVisible();
});

test("nothing scrolls sideways, and the play screen fits the window", async ({ page }) => {
  const overflow = () => page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight]);
  await page.goto("/");
  expect((await overflow())[0]).toBeLessThanOrEqual(0);
  await open(page, "seat-sort");
  expect(Math.max(...(await overflow()))).toBeLessThanOrEqual(0);
  for (const name of ["Run", "Undo", "Hints"]) await expect(page.getByRole("button", { name, exact: true })).toBeInViewport({ ratio: 1 });
});

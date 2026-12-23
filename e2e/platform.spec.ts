import { expect, type Page, test } from "@playwright/test";

/** Accounts, rankings, events and news, against the local stand-in (scripts/local-platform.mjs). */
async function signIn(page: Page, as: string) {
  await page.goto("/profile");
  await page.getByRole("link", { name: "Sign in with GitHub" }).click();
  // The stand-in lists a few names. Any other works too, so tests don't share players.
  await page.goto(`${page.url()}&as=${as}`);
  await expect(page.getByRole("heading", { level: 1, name: as })).toBeVisible();
}

const unique = (word: string) => `${word}-${Math.random().toString(36).slice(2, 8)}`;

async function winLevelOne(page: Page, path = "/play/trading-places") {
  await page.goto(path);
  await page.locator(".blocklyFlyout .blocklyDraggable").filter({ hasText: "swap" }).first().locator(".blocklyText").first().click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
}

const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

test("a guest's wins move to their account, and count for everyone to see", async ({ page }) => {
  await winLevelOne(page);
  await expect(page.getByText("+30 points")).toBeVisible();
  const name = unique("ana");
  await signIn(page, name);
  await expect.poll(async () => (await page.request.get("/api/me")).json()).toMatchObject({ username: name, stars: { "trading-places": 3 }, admin: false });
  await page.goto(`/u/${name}`);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByText("Block Stacker", { exact: true })).toBeVisible();

  // Saving the profile also refreshes the ranking.
  const renamed = unique("anna");
  await page.goto("/profile");
  await page.getByLabel("Name", { exact: true }).fill(renamed);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.goto("/leaderboard");
  await expect(page.getByRole("row", { name: renamed })).toContainText("30");
  await page.goto("/leaderboard/trading-places");
  await expect(page.getByRole("row", { name: renamed })).toBeVisible();
  expect(await fits(page)).toBe(true);

  // Someone else on the same computer starts from zero.
  await page.goto("/profile");
  await expect(page.getByRole("heading", { level: 1, name: renamed })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByText("Newcomer")).toBeVisible();
  await signIn(page, unique("ben"));
  await expect(page.getByText("Newcomer")).toBeVisible();
});

test("the server doesn't take a player's word for it", async ({ page }) => {
  const send = (data: unknown) => page.request.post("/api/solves", { data });
  const wrong = { solutions: [{ slug: "seat-sort", program: [{ do: "call", call: "swap", args: [1, 2] }] }] };
  await page.goto("/");
  expect((await send(wrong)).status()).toBe(401);
  await signIn(page, unique("cheat"));
  expect(await (await send(wrong)).json()).toEqual({ saved: {} });
  expect((await send({ solutions: [{ slug: "seat-sort", program: [], points: 999 }] })).status()).toBe(400);
  expect((await page.request.post("/api/push", { data: { endpoint: "https://169.254.169.254/", keys: { p256dh: "a", auth: "a" } } })).status()).toBe(400);
  expect((await page.goto("/admin"))?.status()).toBe(404);
});

test("an admin runs an event and players see it", async ({ page, browser }) => {
  const title = unique("Sprint");
  await signIn(page, unique("admin"));
  await page.getByRole("link", { name: "Admin" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Admin" })).toBeVisible();
  expect(await fits(page)).toBe(true);

  const plan = page.getByRole("region", { name: "Plan an event" });
  await plan.getByLabel("Title").fill(title);
  await plan.getByLabel("Address").fill(title.toLowerCase());
  await plan.getByLabel("Description").fill("Solve them all before the bell rings.");
  await plan.getByLabel("Starts").fill("2020-01-01T10:00");
  await plan.getByLabel("Ends").fill("2099-01-01T10:00");
  await plan.getByLabel("1. Trading places").check();
  await plan.getByLabel("Show it to players now").check();
  await plan.getByRole("button", { name: "Save event" }).click();
  await expect(plan.getByText("Published.")).toBeVisible();

  const write = page.getByRole("region", { name: "Write an announcement" });
  await write.getByLabel("Title").fill(`News about ${title}`);
  await write.getByLabel("Text").fill("The event is on.");
  await write.getByLabel("Link (optional)").fill(`/events/${title.toLowerCase()}`);
  await write.getByRole("button", { name: "Publish" }).click();
  await expect(write.getByText("Published.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Announcements" }).getByText(`News about ${title}`, { exact: true })).toBeVisible();

  const context = await browser.newContext();
  const player = await context.newPage();
  const name = unique("ben");
  await signIn(player, name);
  await player.goto("/news");
  await player.getByRole("listitem").filter({ hasText: `News about ${title}` }).getByRole("link", { name: "Take a look" }).click();
  await expect(player.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(player.getByText(/Live, ends in/)).toBeVisible();
  const saved = player.waitForResponse("**/api/solves");
  await winLevelOne(player);
  expect((await saved).ok()).toBe(true);
  await context.close();
});

test("a solved level comes back the next day, to be rebuilt from memory", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-23T12:00:00") });
  await winLevelOne(page);
  await page.getByLabel("Move through the run").press("End");
  await page.getByRole("button", { name: "Remember this" }).click();
  const recap = page.getByRole("dialog", { name: "Remember this" });
  await expect(recap.getByText("O(1)", { exact: true })).toBeVisible();
  await recap.getByRole("button", { name: "It doesn’t" }).click();
  await expect(recap.getByText("Right.")).toBeVisible();

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Revise today" })).toBeHidden();
  await page.clock.setSystemTime(new Date("2026-12-24T09:00:00"));
  await page.goto("/");
  await page.getByRole("link", { name: "Start revising (1)" }).click();
  await expect(page.locator(".blocklyFlyout").first()).toBeVisible();
  await expect(page.locator(".blocklyBlockCanvas .blocklyDraggable").and(page.locator(":not(.blocklyFlyout *)"))).toHaveCount(1); // only the start block
  await page.locator(".blocklyFlyout .blocklyDraggable").filter({ hasText: "swap" }).first().locator(".blocklyText").first().click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await page.getByLabel("Move through the run").press("End");
  await expect(page.getByText("Comes back on 27 Dec")).toBeVisible();
  await page.goto("/profile");
  await expect(page.getByRole("img", { name: "Memory: Getting there" })).toBeVisible();
  await expect(page.getByText("Nothing to revise today")).toBeVisible();
  expect(await fits(page)).toBe(true);
});

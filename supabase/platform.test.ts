import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

/**
 * Runs the real migrations in an in-memory Postgres and tries to break the
 * rules. Only what Supabase itself provides (roles, auth.uid) is stubbed.
 */
const ANA = "00000000-0000-0000-0000-00000000000a";
const BEN = "00000000-0000-0000-0000-00000000000b";
const BOSS = "00000000-0000-0000-0000-00000000000c";
const dir = path.join(import.meta.dirname, "migrations");
let db: PGlite;

/** Runs SQL the way Supabase would for this visitor. */
async function as<T = Record<string, unknown>>(who: string | null | "server", sql: string): Promise<T[]> {
  const role = who === "server" ? "service_role" : who ? "authenticated" : "anon";
  await db.exec(`set role ${role}; select set_config('request.uid', '${who === "server" || !who ? "" : who}', false);`);
  try {
    return (await db.query<T>(sql)).rows;
  } finally {
    await db.exec("reset role");
  }
}
const solve = (user: string, level: string, points: number, steps = 10, stars = 3) =>
  as("server", `select public.record_solve('${user}', '${level}', ${stars}, ${points}, 3, ${steps}) ok`);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readFileSync(path.join(import.meta.dirname, "local.sql"), "utf8"));
  for (const file of readdirSync(dir).sort()) await db.exec(readFileSync(path.join(dir, file), "utf8"));
}, 30_000);

beforeEach(async () => {
  await db.exec(`
    delete from auth.users; delete from public.events; delete from public.announcements;
    insert into auth.users values ('${ANA}', '{"user_name":"Ana_Banana"}'), ('${BEN}', '{"user_name":"ben"}'), ('${BOSS}', '{}');
    insert into public.admins values ('${BOSS}');
  `);
});

describe("profiles", () => {
  it("are made for every new account, with a safe and unique name", async () => {
    await db.exec(`insert into auth.users values
      ('00000000-0000-0000-0000-000000000001', '{"user_name":"ben"}'),
      ('00000000-0000-0000-0000-000000000002', '{"user_name":"<script>"}'),
      ('00000000-0000-0000-0000-000000000003', null),
      ('00000000-0000-0000-0000-000000000004', '{"user_name":"a-very-long-name-that-goes-on-and-on"}')`);
    const names = (await as<{ username: string }>(null, "select username from public.profiles order by id")).map((r) => r.username);
    expect(names).toEqual(expect.arrayContaining(["ana-banana", "ben", "script", "player-000000000001"]));
    expect(new Set(names).size).toBe(7);
    for (const n of names) expect(n).toMatch(/^[a-z0-9][a-z0-9-]{1,18}[a-z0-9]$/);
  });

  it("can only be changed by their owner", async () => {
    await as(ANA, `update public.profiles set username = 'hacked' where id = '${BEN}'`);
    await as(ANA, `update public.profiles set username = 'ana' where id = '${ANA}'`);
    expect(await as(null, "select username from public.profiles where username in ('ana', 'hacked')")).toEqual([{ username: "ana" }]);
    await expect(as(null, "update public.profiles set hero = 1")).rejects.toThrow(/permission/);
    await expect(as(ANA, "update public.profiles set created_at = now()")).rejects.toThrow(/permission/);
    await expect(as(ANA, `update public.profiles set username = 'Bad Name' where id = '${ANA}'`)).rejects.toThrow();
  });
});

describe("nobody can give themselves", () => {
  it.each([
    ["points", `insert into public.solves values ('${ANA}', 'x', 3, 999, 1, 1)`],
    ["points through the server's function", `select public.record_solve('${ANA}', 'x', 3, 999, 1, 1)`],
    ["runs", `select public.count_runs('${ANA}', -5)`],
    ["event points", `insert into public.event_solves values (1, '${ANA}', 'x', 3, 999)`],
    ["activity", `insert into public.activity values ('${ANA}')`],
    ["admin rights", `insert into public.admins values ('${ANA}')`],
    ["a look at who the admins are", "select * from public.admins"],
    ["a new event", "insert into public.events (slug, title, blurb, level_slugs, starts_at, ends_at) values ('abc', 'abc', 'abc', '{x}', now(), now() + interval '1 day')"],
    ["an announcement", "insert into public.announcements (title, body) values ('abc', 'abc')"],
    ["the admin numbers", "select public.admin_stats()"],
    ["someone else's notifications", `insert into public.push_subscriptions values ('https://x', '${BEN}', 'k', 'a')`],
  ])("%s", async (_, sql) => {
    await expect(as(ANA, sql)).rejects.toThrow(/permission|row-level|admins only/);
    await expect(as(null, sql)).rejects.toThrow(/permission|row-level|admins only/);
  });
});

describe("scores", () => {
  it("keep the best result only", async () => {
    await solve(ANA, "a", 20, 10, 2);
    await solve(ANA, "a", 10, 5, 1);
    expect(await as(null, "select points, steps from public.solves")).toEqual([{ points: 20, steps: 10 }]);
    await solve(ANA, "a", 20, 8, 2);
    expect(await as(null, "select points, steps from public.solves")).toEqual([{ points: 20, steps: 8 }]);
  });

  it("rank by points, then by who got there first", async () => {
    await solve(ANA, "a", 30);
    await solve(BEN, "a", 30);
    await solve(BOSS, "a", 60);
    await db.exec(`update public.solves set improved_at = now() - interval '1 hour' where user_id = '${BEN}'`);
    const rows = await as<{ username: string; place: number }>(null, "select username, place from public.leaderboard order by place");
    expect(rows.map((r) => r.place)).toEqual([1, 2, 3]);
    expect(rows.slice(1).map((r) => r.username)).toEqual(["ben", "ana-banana"]);
  });

  it("stop counting after the daily limit", async () => {
    await db.exec(`insert into public.activity (user_id, runs) values ('${ANA}', 500)`);
    expect(await as("server", `select public.count_runs('${ANA}', 1) ok`)).toEqual([{ ok: false }]);
    expect(await as("server", `select public.count_runs('${BEN}', 5) ok`)).toEqual([{ ok: true }]);
  });
});

describe("events", () => {
  const add = (slug: string, from: string, to: string, published = true) =>
    as(BOSS, `insert into public.events (slug, title, blurb, level_slugs, starts_at, ends_at, published)
      values ('${slug}', 'Title', 'Blurb', '{a,b}', now() + interval '${from}', now() + interval '${to}', ${published})`);

  it("only count results while they run, on their own levels", async () => {
    await add("live", "-1 hour", "1 hour");
    await add("over", "-2 hours", "-1 hour");
    await add("draft", "-1 hour", "1 hour", false);
    await solve(ANA, "a", 30);
    await solve(ANA, "other", 30);
    const rows = await as(null, "select e.slug, l.username, l.points from public.event_leaderboard l join public.events e on e.id = l.event_id");
    expect(rows).toEqual([{ slug: "live", username: "ana-banana", points: 30 }]);
  });

  it("stay hidden until published", async () => {
    await add("draft", "0", "1 hour", false);
    expect(await as(ANA, "select * from public.events")).toEqual([]);
    expect(await as(BOSS, "select slug from public.events")).toEqual([{ slug: "draft" }]);
  });
});

describe("news", () => {
  it("appears on time", async () => {
    await as(BOSS, "insert into public.announcements (title, body, publish_at) values ('Now', 'body', now()), ('Later', 'body', now() + interval '1 day')");
    expect(await as(null, "select title from public.announcements")).toEqual([{ title: "Now" }]);
  });

  it.each(["javascript:alert(1)", "//evil.example", "/\\evil.example", "http://plain.example"])("rejects the link %s", async (link) => {
    await expect(as(BOSS, `insert into public.announcements (title, body, link) values ('abc', 'abc', '${link}')`)).rejects.toThrow(/check/);
  });
});

it("gives admins their numbers", async () => {
  await solve(ANA, "a", 30, 10, 3);
  await solve(BEN, "a", 20, 10, 2);
  await as("server", `select public.count_runs(id, 1) from public.profiles where username <> 'ben'`);
  const [{ stats }] = await as<{ stats: Record<string, unknown> }>(BOSS, "select public.admin_stats() stats");
  expect(stats).toMatchObject({ players: 3, solves: 2, subscribers: 0, levels: { a: { solved: 2, stars: 2.5 } } });
  expect(stats.days).toHaveLength(14);
  expect((stats.days as { players: number }[]).at(-1)?.players).toBe(2);
});

it("deleting an account deletes everything about it", async () => {
  await solve(ANA, "a", 30);
  await as(ANA, `insert into public.push_subscriptions values ('https://x', '${ANA}', 'k', 'a')`);
  await db.exec(`delete from auth.users where id = '${ANA}'`);
  for (const t of ["solves", "activity", "push_subscriptions"]) expect(await as("server", `select * from public.${t}`)).toEqual([]);
});

it("has row level security on every table", async () => {
  const { rows } = await db.query("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
  expect(rows).toEqual([]);
});

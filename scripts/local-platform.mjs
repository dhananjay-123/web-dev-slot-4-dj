/**
 * A stand-in for Supabase, for development and browser tests. It runs our real
 * migrations in an in-memory Postgres, so the real access rules apply. It
 * understands only the requests this app makes, and signs anyone in without a
 * password. It listens on this computer only. Everything is gone when it stops.
 */
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

const PORT = 54321;
const dir = path.join(import.meta.dirname, "../supabase");
const db = new PGlite();
await db.exec(readFileSync(path.join(dir, "local.sql"), "utf8"));
for (const file of readdirSync(path.join(dir, "migrations")).sort()) await db.exec(readFileSync(path.join(dir, "migrations", file), "utf8"));

const users = new Map(); // name -> id
async function userId(name) {
  if (!users.has(name)) {
    const id = randomUUID();
    users.set(name, id);
    await db.query("insert into auth.users values ($1, $2)", [id, { user_name: name }]);
    if (name.startsWith("admin")) await db.query("insert into public.admins values ($1)", [id]);
  }
  return users.get(name);
}

const quote = (v) => `'${String(v).replaceAll("'", "''")}'`;
const name = (v) => `"${v.trim().replaceAll('"', "")}"`;
const base64 = (x) => Buffer.from(JSON.stringify(x)).toString("base64url");

function subject(req) {
  try {
    return JSON.parse(Buffer.from(req.headers.authorization.split(".")[1], "base64url")).sub ?? "";
  } catch {
    return "";
  }
}

const COMPARE = { eq: "=", gt: ">", gte: ">=", lt: "<", lte: "<=" };
function where(params) {
  const parts = [];
  for (const [key, value] of params) {
    if (["select", "order", "limit", "offset", "columns", "on_conflict"].includes(key)) continue;
    const [, op, rest] = /^(\w+)\.(.*)$/s.exec(value);
    if (op === "is") parts.push(`${name(key)} is ${rest === "null" ? "null" : "not null"}`);
    else if (op === "in") parts.push(`${name(key)} in (${JSON.parse(`[${rest.slice(1, -1).replace(/(^|,)([^",]+)/g, '$1"$2"')}]`).map(quote)})`);
    else if (COMPARE[op]) parts.push(`${name(key)} ${COMPARE[op]} ${quote(rest)}`);
    else throw new Error(`The local stand-in doesn't know the filter "${op}".`);
  }
  return parts.length ? ` where ${parts.join(" and ")}` : "";
}

const columns = (params) => (params.get("select") ?? "*").split(",").map((c) => (c.trim() === "*" ? "*" : name(c))).join(", ");

function query(method, table, params, body, prefer) {
  const target = `public.${name(table)}`;
  const returning = prefer.includes("return=representation") ? ` returning ${columns(params)}` : "";
  if (method === "GET" || method === "HEAD") {
    const order = params.get("order")?.split(",").map((o) => { const [c, d] = o.split("."); return `${name(c)} ${d === "desc" ? "desc" : "asc"}`; });
    return `select ${columns(params)} from ${target}${where(params)}${order ? ` order by ${order}` : ""}${params.get("limit") ? ` limit ${Number(params.get("limit"))}` : ""}`;
  }
  if (method === "DELETE") return `delete from ${target}${where(params)}${returning}`;
  const rows = [body].flat();
  const cols = Object.keys(rows[0]).map(name);
  const data = `json_populate_recordset(null::${target}, ${quote(JSON.stringify(rows))})`;
  if (method === "PATCH") return `update ${target} set (${cols}) = (select ${cols} from ${data})${where(params)}${returning}`.replace(/set \(("[^,]+")\) = \(/, "set $1 = (");
  const conflict = prefer.includes("merge-duplicates") ? ` on conflict (${params.get("on_conflict") ?? "endpoint"}) do update set ${cols.map((c) => `${c} = excluded.${c}`)}` : "";
  return `insert into ${target} (${cols}) select ${cols} from ${data}${conflict}${returning}`;
}

async function rest(req, url, body) {
  const uid = subject(req);
  const role = uid ? "authenticated" : req.headers.apikey === "local-secret" ? "service_role" : "anon";
  const prefer = req.headers.prefer ?? "";
  const [, , , table, fn] = url.pathname.split("/");
  const sql = fn
    ? `select to_json(public.${name(fn)}(${Object.entries(body ?? {}).map(([k, v]) => `${name(k)} => ${quote(v)}`)})) r`
    : query(req.method, table, url.searchParams, body, prefer);
  try {
    const rows = await db.transaction(async (tx) => {
      await tx.exec(`set local role ${role}; select set_config('request.uid', ${quote(uid)}, true)`);
      if (fn) return (await tx.query(sql)).rows[0].r;
      if (/^(insert|update|delete)/.test(sql) && !prefer.includes("return=representation")) return void (await tx.query(sql));
      return (await tx.query(`with r as (${sql}) select coalesce(json_agg(r), '[]') r from r`)).rows[0].r;
    });
    const one = req.headers.accept?.includes("pgrst.object");
    if (one && rows.length !== 1) return [406, { code: "PGRST116", message: "Expected one row", details: `The result contains ${rows.length} rows` }];
    return [200, one ? rows[0] : rows, Array.isArray(rows) ? { "content-range": `0-${rows.length}/${rows.length}` } : {}];
  } catch (e) {
    return [e.code === "42501" ? 403 : e.code === "23505" ? 409 : 400, { code: e.code, message: e.message }];
  }
}

const codes = new Map();
const session = (id) => {
  const expires_at = Math.floor(Date.now() / 1000) + 86_400;
  const user = { id, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
  return { access_token: `${base64({ alg: "none", typ: "JWT" })}.${base64({ sub: id, exp: expires_at })}.local`, token_type: "bearer", expires_in: 86_400, expires_at, refresh_token: id, user };
};

async function auth(req, url, body) {
  switch (url.pathname) {
    case "/auth/v1/authorize": {
      const back = new URL(url.searchParams.get("redirect_to"));
      const as = url.searchParams.get("as");
      if (!as) {
        const link = (n) => `<li><a href="${url.pathname}?${new URLSearchParams({ redirect_to: back.href, as: n })}">${n}</a></li>`;
        return [200, `<!doctype html><title>Local sign-in</title><h1>Sign in as</h1><ul>${["ana", "ben", "admin"].map(link).join("")}</ul>`];
      }
      const code = randomUUID();
      codes.set(code, await userId(as));
      back.searchParams.set("code", code);
      return [302, "", { location: back.href }];
    }
    case "/auth/v1/token": {
      const id = codes.get(body.auth_code) ?? [...users.values()].find((u) => u === body.refresh_token);
      codes.delete(body.auth_code);
      return id ? [200, session(id)] : [400, { message: "Unknown code" }];
    }
    case "/auth/v1/user": {
      const id = subject(req);
      return [...users.values()].includes(id) ? [200, session(id).user] : [401, { message: "Unknown user" }];
    }
    default:
      return [204, ""];
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  let text = "";
  for await (const chunk of req) text += chunk;
  let answer;
  try {
    const body = text ? JSON.parse(text) : undefined;
    answer = await (url.pathname.startsWith("/rest/v1/") ? rest : auth)(req, url, body);
  } catch (e) {
    console.error(req.method, req.url, e);
    answer = [500, { message: String(e) }];
  }
  const [status, data, headers] = answer;
  const html = typeof data === "string" && data.startsWith("<");
  res.writeHead(status, { "content-type": html ? "text/html" : "application/json", ...headers });
  res.end(req.method === "HEAD" || data === undefined || data === "" ? undefined : html ? data : JSON.stringify(data));
}).listen(PORT, "127.0.0.1", () => console.log(`Local platform on http://127.0.0.1:${PORT}`));

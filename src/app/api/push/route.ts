import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { accountsOpen } from "@/lib/platform";
import { currentUser, serverDb, userDb } from "@/server/db";
import { isPushAddress } from "@/server/pushHosts";

const key = z.string().regex(/^[\w-]+=*$/);
const deviceSchema = z.object({
  endpoint: z.string().max(1000).refine(isPushAddress).transform((e) => new URL(e).href),
  keys: z.object({ p256dh: key.max(200), auth: key.max(100) }),
});
const MAX_DEVICES = 10;

async function read(request: NextRequest) {
  if (!accountsOpen) return null;
  const db = await userDb();
  const user = await currentUser(db);
  return user ? { db, user, body: (await request.json().catch(() => null)) as unknown } : null;
}

/** Turns notifications on for this device. */
export async function POST(request: NextRequest) {
  const input = await read(request);
  if (!input) return NextResponse.json({ problem: "Sign in first." }, { status: 401 });
  const parsed = deviceSchema.safeParse(input.body);
  if (!parsed.success) return NextResponse.json({ problem: "That isn't a push subscription." }, { status: 400 });

  const { count } = await input.db.from("push_subscriptions").select("*", { count: "exact", head: true });
  if ((count ?? 0) >= MAX_DEVICES) return NextResponse.json({ problem: "Too many devices." }, { status: 409 });
  // A shared computer keeps its address when another player signs in, so it moves to them.
  const { endpoint, keys } = parsed.data;
  const { error } = await serverDb().from("push_subscriptions").upsert({ endpoint, user_id: input.user, ...keys });
  return error ? NextResponse.json({ problem: "Saving failed." }, { status: 503 }) : NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const input = await read(request);
  if (!input) return NextResponse.json({ problem: "Sign in first." }, { status: 401 });
  const parsed = z.object({ endpoint: z.string().max(1000) }).safeParse(input.body);
  if (parsed.success) await input.db.from("push_subscriptions").delete().eq("endpoint", parsed.data.endpoint);
  return NextResponse.json({ ok: true });
}

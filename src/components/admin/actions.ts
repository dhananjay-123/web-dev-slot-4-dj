"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getPacks } from "@/levels/load";
import { accountsOpen } from "@/lib/platform";
import { currentUser, serverDb, userDb } from "@/server/db";
import { pushReady, sendPush } from "@/server/push";

export interface Result {
  ok: boolean;
  text: string;
}

const no = (text: string): Result => ({ ok: false, text });

/**
 * Actions can be called by anyone who knows their address, so each one checks
 * the player again. The database rules then check a second time.
 */
async function adminDb() {
  if (!accountsOpen) return null;
  const db = await userDb();
  if (!(await currentUser(db))) return null;
  const { data } = await db.rpc("is_admin");
  return data === true ? db : null;
}

function refresh() {
  revalidatePath("/news");
  revalidatePath("/api/news");
  revalidatePath("/(site)/events/[slug]", "page");
  revalidatePath("/admin");
}

const id = z.coerce.number().int().positive();
const checkbox = z.literal("on").optional().transform(Boolean);
const text = (min: number, max: number) => z.string().trim().min(min).max(max);

const announcementSchema = z.object({
  title: text(3, 80),
  body: text(3, 1000),
  link: z.string().trim().max(300).regex(/^(\/([^/\\].*)?|https:\/\/.+)?$/, "Links start with / or https://").transform((l) => l || null),
  publish_at: z.iso.datetime().or(z.literal("")),
  pinned: checkbox,
  push: checkbox,
});

export async function saveAnnouncement(form: FormData): Promise<Result> {
  const db = await adminDb();
  if (!db) return no("Only admins can do this.");
  const parsed = announcementSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return no(`Please check the form. ${parsed.error.issues[0].message}`);
  const { push, publish_at, ...rest } = parsed.data;
  const later = publish_at !== "" && Date.parse(publish_at) > Date.now();
  const { data, error } = await db.from("announcements").insert({ ...rest, publish_at: publish_at || new Date().toISOString() }).select("id").single();
  if (error) return no("Saving failed.");
  refresh();
  if (later) return { ok: true, text: "Scheduled. It appears by itself at that time." };
  if (!push) return { ok: true, text: "Published." };
  const sent = await notify(Number(data.id));
  return { ok: sent.ok, text: `Published. ${sent.text}` };
}

/** Sends an announcement to phones and computers. Only ever once. */
export async function pushAnnouncement(form: FormData): Promise<Result> {
  if (!(await adminDb())) return no("Only admins can do this.");
  const parsed = id.safeParse(form.get("id"));
  return parsed.success ? notify(parsed.data) : no("That announcement doesn’t exist.");
}

async function notify(announcement: number): Promise<Result> {
  if (!pushReady()) return no("Notifications aren’t set up on this server.");
  const db = serverDb();
  // Marking it first means that two clicks can't send it twice.
  const { data } = await db
    .from("announcements")
    .update({ pushed_at: new Date().toISOString() })
    .eq("id", announcement).is("pushed_at", null).lte("publish_at", new Date().toISOString())
    .select("title, body, link").maybeSingle();
  if (!data) return no("It was sent before, or isn’t published yet.");
  const body = data.body.length > 160 ? `${data.body.slice(0, 159)}…` : data.body;
  try {
    const { sent, failed, removed } = await sendPush({ title: data.title, body, url: data.link ?? "/news" });
    refresh();
    return { ok: true, text: `Sent to ${sent} ${sent === 1 ? "device" : "devices"}.${failed ? ` ${failed} failed.` : ""}${removed ? ` Removed ${removed} that no longer exist.` : ""}` };
  } catch {
    return no("Sending stopped halfway. Some devices may have received it.");
  }
}

export async function togglePinned(form: FormData): Promise<Result> {
  const db = await adminDb();
  const parsed = id.safeParse(form.get("id"));
  if (!db || !parsed.success) return no("Only admins can do this.");
  const { error } = await db.from("announcements").update({ pinned: form.get("pinned") === "yes" }).eq("id", parsed.data);
  refresh();
  return error ? no("Saving failed.") : { ok: true, text: "Saved." };
}

const eventSchema = z
  .object({
    title: text(3, 60),
    slug: z.string().regex(/^[a-z0-9-]{3,50}$/, "The address needs 3 to 50 lowercase letters, numbers or dashes."),
    blurb: text(3, 400),
    starts_at: z.iso.datetime("Choose when it starts."),
    ends_at: z.iso.datetime("Choose when it ends."),
    published: checkbox,
  })
  .refine((e) => Date.parse(e.ends_at) > Date.parse(e.starts_at), "It must end after it starts.");

export async function saveEvent(form: FormData): Promise<Result> {
  const db = await adminDb();
  if (!db) return no("Only admins can do this.");
  const parsed = eventSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return no(`Please check the form. ${parsed.error.issues[0].message}`);
  const known = new Set(getPacks().flatMap((p) => p.levels.map((l) => l.slug)));
  const level_slugs = form.getAll("level").filter((l): l is string => typeof l === "string" && known.has(l));
  if (!level_slugs.length) return no("Choose at least one level.");
  const { error } = await db.from("events").insert({ ...parsed.data, level_slugs });
  if (error) return no(error.code === "23505" ? "Another event already has that address." : "Saving failed.");
  refresh();
  return { ok: true, text: parsed.data.published ? "Published." : "Saved as a draft." };
}

export async function togglePublished(form: FormData): Promise<Result> {
  const db = await adminDb();
  const parsed = id.safeParse(form.get("id"));
  if (!db || !parsed.success) return no("Only admins can do this.");
  const { error } = await db.from("events").update({ published: form.get("published") === "yes" }).eq("id", parsed.data);
  refresh();
  return error ? no("Saving failed.") : { ok: true, text: "Saved." };
}

export async function remove(form: FormData): Promise<Result> {
  const db = await adminDb();
  const parsed = z.object({ id, table: z.enum(["events", "announcements"]) }).safeParse(Object.fromEntries(form));
  if (!db || !parsed.success) return no("Only admins can do this.");
  const { error } = await db.from(parsed.data.table).delete().eq("id", parsed.data.id);
  refresh();
  return error ? no("Deleting failed.") : { ok: true, text: "Deleted." };
}

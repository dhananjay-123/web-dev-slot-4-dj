"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { accountsOpen, HEROES, USERNAME } from "@/lib/platform";
import { currentUser, userDb } from "@/server/db";

const schema = z.object({ username: z.string().regex(USERNAME), hero: z.coerce.number().int().min(0).max(HEROES - 1) });

export async function saveProfile(form: FormData): Promise<{ ok: boolean; text: string }> {
  if (!accountsOpen) return { ok: false, text: "Accounts aren’t open yet." };
  const db = await userDb();
  const id = await currentUser(db);
  if (!id) return { ok: false, text: "Please sign in again." };
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, text: "That name isn’t allowed. Use 3 to 20 lowercase letters, numbers or dashes." };
  const { error } = await db.from("profiles").update(parsed.data).eq("id", id);
  if (error) return { ok: false, text: error.code === "23505" ? "Someone already has that name." : "Saving failed. Please try again." };
  revalidatePath("/leaderboard");
  // With a type, this is the path of the file, so it includes the group.
  revalidatePath("/(site)/leaderboard/[level]", "page");
  revalidatePath("/(site)/u/[name]", "page");
  return { ok: true, text: "Saved. Rankings show it within a minute." };
}

import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

const url = process.env.SUPABASE_URL ?? "";
const publishable = process.env.SUPABASE_PUBLISHABLE_KEY ?? "";

const anonymous = { auth: { persistSession: false, autoRefreshToken: false } };

/** Sees what any visitor sees. For pages that are cached for everyone. */
export const publicDb = () => createClient(url, publishable, anonymous);

/** Acts as the signed-in player. The database's own rules apply. */
export async function userDb() {
  const store = await cookies();
  return createServerClient(url, publishable, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Pages can't set cookies. src/proxy.ts keeps their session fresh.
        }
      },
    },
  });
}

/** Skips every database rule. Only for results this server has checked itself. */
export function serverDb() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("SUPABASE_SECRET_KEY is not set.");
  return createClient(url, secret, anonymous);
}

/** The signed-in player's id, checked with the auth server and not just read from the cookie. */
export async function currentUser(db: Awaited<ReturnType<typeof userDb>>): Promise<string | null> {
  const { data } = await db.auth.getUser();
  return data.user?.id ?? null;
}

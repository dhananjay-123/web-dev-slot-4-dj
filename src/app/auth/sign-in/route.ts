import { type NextRequest, NextResponse } from "next/server";
import { accountsOpen } from "@/lib/platform";
import { userDb } from "@/server/db";

export async function GET(request: NextRequest) {
  const failed = NextResponse.redirect(new URL("/profile?problem=sign-in", request.nextUrl.origin));
  if (!accountsOpen) return failed;
  const db = await userDb();
  const { data } = await db.auth.signInWithOAuth({
    provider: "github",
    options: { redirectTo: new URL("/auth/callback", request.nextUrl.origin).href },
  });
  return data.url ? NextResponse.redirect(data.url) : failed;
}

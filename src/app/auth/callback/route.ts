import { type NextRequest, NextResponse } from "next/server";
import { accountsOpen } from "@/lib/platform";
import { userDb } from "@/server/db";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const ok = accountsOpen && code && !(await (await userDb()).auth.exchangeCodeForSession(code)).error;
  return NextResponse.redirect(new URL(ok ? "/profile" : "/profile?problem=sign-in", request.nextUrl.origin));
}

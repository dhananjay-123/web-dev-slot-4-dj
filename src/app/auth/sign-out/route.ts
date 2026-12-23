import { type NextRequest, NextResponse } from "next/server";
import { accountsOpen } from "@/lib/platform";
import { userDb } from "@/server/db";

export async function POST(request: NextRequest) {
  if (accountsOpen) await (await userDb()).auth.signOut({ scope: "local" });
  return NextResponse.redirect(new URL("/profile", request.nextUrl.origin), 303);
}

import { NextResponse } from "next/server";
import { getNews } from "@/server/queries";

export const dynamic = "force-static";
export const revalidate = 60;

export async function GET() {
  const news = await getNews();
  const over = Date.now() - 86_400_000;
  return NextResponse.json({
    announcements: news?.announcements.slice(0, 5) ?? [],
    events: news?.events.filter((e) => Date.parse(e.ends_at) > over) ?? [],
  });
}

"use client";

import Link from "next/link";
import { useEffect } from "react";
import type { Announcement } from "@/lib/platform";
import { markNewsSeen } from "@/lib/unread";

export function NewsLink({ link }: { link: string }) {
  const look = "font-semibold text-mint underline underline-offset-4";
  return link.startsWith("/") ? <Link href={link} className={look}>Take a look</Link> : <a href={link} rel="noopener noreferrer" className={look}>Open link</a>;
}

export function NewsFeed({ announcements }: { announcements: Announcement[] }) {
  useEffect(markNewsSeen, []);
  if (!announcements.length) return <p className="slot p-6 text-center text-muted">No news yet. Announcements will show up here.</p>;
  return (
    <ul className="grid gap-4">
      {announcements.map((a) => (
        <li key={a.id} className={`panel p-4 sm:p-5 ${a.pinned ? "border-amber/70!" : ""}`}>
          <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
            <time dateTime={a.publish_at}>{new Date(a.publish_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}</time>
            {a.pinned && <span className="font-semibold text-amber">Pinned</span>}
          </p>
          <h3 className="mt-1 text-xl font-bold">{a.title}</h3>
          <p className="mt-2 max-w-[70ch] leading-relaxed whitespace-pre-line text-muted">{a.body}</p>
          {a.link && <p className="mt-3"><NewsLink link={a.link} /></p>}
        </li>
      ))}
    </ul>
  );
}

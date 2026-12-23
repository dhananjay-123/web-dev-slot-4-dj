"use client";

import { type ReactNode, useRef, useState, useTransition } from "react";
import type { LevelSummary } from "@/levels/types";
import { type Announcement, eventPhase, type GameEvent } from "@/lib/platform";
import { useNow } from "@/lib/useNow";
import { Dialog } from "../ui/Dialog";
import { pushAnnouncement, remove, type Result, saveAnnouncement, saveEvent, togglePinned, togglePublished } from "./actions";

type Action = (form: FormData) => Promise<Result>;

function useAction(action: Action, done?: () => void) {
  const [busy, start] = useTransition();
  const [result, setResult] = useState<Result | null>(null);
  const run = (form: FormData) =>
    start(async () => {
      try {
        const answer = await action(form);
        setResult(answer);
        if (answer.ok) done?.();
      } catch {
        setResult({ ok: false, text: "No answer from the server. Check whether it was saved before trying again." });
      }
    });
  return { busy, result, run };
}

const Note = ({ result }: { result: Result | null }) => <p role="status" className={`text-sm ${result?.ok ? "text-mint" : "text-danger"}`}>{result?.text}</p>;

/** Keeps what was typed when something is wrong, unlike `<form action>`. */
function Form({ action, button, children }: { action: Action; button: string; children: ReactNode }) {
  const form = useRef<HTMLFormElement>(null);
  const { busy, result, run } = useAction(action, () => form.current?.reset());
  return (
    <form ref={form} className="grid gap-4" onSubmit={(e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      // The browser knows the admin's time zone and the server doesn't.
      for (const name of ["publish_at", "starts_at", "ends_at"]) {
        const value = data.get(name);
        if (typeof value === "string" && value) data.set(name, new Date(value).toISOString());
      }
      run(data);
    }}>
      {children}
      <div className="flex flex-wrap items-center gap-3"><button type="submit" disabled={busy} className="btn btn-main">{busy ? "Saving…" : button}</button><Note result={result} /></div>
    </form>
  );
}

function Field({ label, help, children }: { label: string; help?: string; children: ReactNode }) {
  return <label className="grid min-w-0 content-start gap-1.5"><span className="font-semibold">{label}</span>{children}{help && <span className="text-sm text-muted">{help}</span>}</label>;
}

function Check({ name, value, label }: { name: string; value?: string; label: string }) {
  return <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name={name} value={value} className="size-5 shrink-0 accent-mint" />{label}</label>;
}

function Quick({ action, fields, children, confirm }: { action: Action; fields: Record<string, string>; children: string; confirm?: string }) {
  const [asking, setAsking] = useState(false);
  const { busy, result, run } = useAction(action);
  const go = () => {
    setAsking(false);
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.set(k, v);
    run(form);
  };
  return (
    <>
      <button type="button" disabled={busy} onClick={confirm ? () => setAsking(true) : go} className="btn btn-quiet px-3 text-sm">{busy ? "Working…" : children}</button>
      {result && !result.ok && <Note result={result} />}
      {result?.ok && action === pushAnnouncement && <Note result={result} />}
      {confirm && (
        <Dialog open={asking} title={`${children}?`} onClose={() => setAsking(false)}>
          <p className="text-muted">{confirm}</p>
          <div className="mt-5 flex justify-end gap-3"><button type="button" onClick={() => setAsking(false)} className="btn">Cancel</button><button type="button" onClick={go} className="btn btn-main">{children}</button></div>
        </Dialog>
      )}
    </>
  );
}

export function AnnouncementAdmin({ list, pushReady, subscribers }: { list: Announcement[]; pushReady: boolean; subscribers: number }) {
  const now = useNow();
  const people = `${subscribers} ${subscribers === 1 ? "player" : "players"}`;
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <section aria-labelledby="write" className="panel p-4 sm:p-5">
        <h2 id="write" className="mb-4 font-pixel text-2xl">Write an announcement</h2>
        <Form action={saveAnnouncement} button="Publish">
          <Field label="Title"><input name="title" required minLength={3} maxLength={80} className="field" /></Field>
          <Field label="Text"><textarea name="body" required minLength={3} maxLength={1000} rows={5} className="field" /></Field>
          <Field label="Link (optional)" help="A page such as /events/new-year, or an https:// address."><input name="link" maxLength={300} pattern="(/|https://).*" className="field" /></Field>
          <Field label="Publish later (optional)" help="Your local time. Notifications only go out for posts published now."><input type="datetime-local" name="publish_at" className="field" /></Field>
          <div>
            <Check name="pinned" label="Pin it to the home page" />
            {pushReady ? <Check name="push" label={`Send a notification to ${people}`} /> : <p className="text-sm text-muted">Notifications aren’t set up. See docs/SETUP.md.</p>}
          </div>
        </Form>
      </section>
      <section aria-labelledby="posted" className="panel p-4 sm:p-5">
        <h2 id="posted" className="mb-4 font-pixel text-2xl">Announcements</h2>
        {!list.length && <p className="text-muted">None yet.</p>}
        <ul className="divide-y divide-line/60">
          {list.map((a) => {
            const waiting = now > 0 && Date.parse(a.publish_at) > now + 30_000;
            return (
              <li key={a.id} className="py-3">
                <p className="font-semibold">{a.title}</p>
                <p className="text-sm text-muted">{waiting ? "Scheduled for " : ""}<LocalTime iso={a.publish_at} />{a.pinned && " · Pinned"}{a.pushed_at && " · Notification sent"}</p>
                <div className="-ml-3 flex flex-wrap items-center">
                  <Quick action={togglePinned} fields={{ id: String(a.id), pinned: a.pinned ? "no" : "yes" }}>{a.pinned ? "Unpin" : "Pin"}</Quick>
                  {pushReady && !a.pushed_at && !waiting && <Quick action={pushAnnouncement} fields={{ id: String(a.id) }} confirm={`“${a.title}” goes to ${people} right away. This can’t be undone.`}>Send notification</Quick>}
                  <Quick action={remove} fields={{ id: String(a.id), table: "announcements" }} confirm={`“${a.title}” disappears for everyone.`}>Delete</Quick>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

export function EventAdmin({ list, levels }: { list: GameEvent[]; levels: LevelSummary[] }) {
  const now = useNow();
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <section aria-labelledby="plan" className="panel p-4 sm:p-5">
        <h2 id="plan" className="mb-4 font-pixel text-2xl">Plan an event</h2>
        <Form action={saveEvent} button="Save event">
          <Field label="Title"><input name="title" required minLength={3} maxLength={60} className="field" /></Field>
          <Field label="Address" help="Shown as /events/…, for example new-year-sprint."><input name="slug" required pattern="[a-z0-9\-]{3,50}" autoCapitalize="none" className="field" /></Field>
          <Field label="Description"><textarea name="blurb" required minLength={3} maxLength={400} rows={3} className="field" /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Starts"><input type="datetime-local" name="starts_at" required className="field" /></Field>
            <Field label="Ends"><input type="datetime-local" name="ends_at" required className="field" /></Field>
          </div>
          <fieldset>
            <legend className="font-semibold">Levels</legend>
            <div className="grid gap-x-4 xs:grid-cols-2">{levels.map((l) => <Check key={l.slug} name="level" value={l.slug} label={`${l.number}. ${l.title}`} />)}</div>
          </fieldset>
          <Check name="published" label="Show it to players now" />
        </Form>
      </section>
      <section aria-labelledby="planned" className="panel p-4 sm:p-5">
        <h2 id="planned" className="mb-4 font-pixel text-2xl">Events</h2>
        {!list.length && <p className="text-muted">None yet.</p>}
        <ul className="divide-y divide-line/60">
          {list.map((e) => (
            <li key={e.id} className="py-3">
              <p className="font-semibold">{e.title}</p>
              <p className="text-sm text-muted">{e.published ? { soon: "Coming up", live: "Live", over: "Finished" }[eventPhase(e, now)] : "Draft"} · <LocalTime iso={e.starts_at} /> to <LocalTime iso={e.ends_at} /></p>
              <div className="-ml-3 flex flex-wrap items-center">
                <Quick action={togglePublished} fields={{ id: String(e.id), published: e.published ? "no" : "yes" }}>{e.published ? "Hide" : "Publish"}</Quick>
                <Quick action={remove} fields={{ id: String(e.id), table: "events" }} confirm={`“${e.title}” and its ranking are deleted for good.`}>Delete</Quick>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** The server doesn't know the visitor's time zone, so this is filled in by the browser. */
function LocalTime({ iso }: { iso: string }) {
  const now = useNow();
  return <time dateTime={iso}>{now ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "…"}</time>;
}

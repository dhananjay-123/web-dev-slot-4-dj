"use client";

import { useEffect, useState } from "react";
import { useMe } from "@/lib/remote";
import { PixelIcon } from "../ui/PixelIcon";

const KEY = process.env.PUSH_KEY ?? "";
type State = "loading" | "unsupported" | "blocked" | "off" | "on" | "busy";

const canPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function current(): Promise<PushSubscription | null> {
  const worker = await navigator.serviceWorker.getRegistration("/sw.js");
  return (await worker?.pushManager.getSubscription()) ?? null;
}

const send = (method: string, body: unknown) => fetch("/api/push", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** Asks for permission only after a click, never by itself. */
export function PushToggle() {
  const me = useMe();
  const [state, setState] = useState<State>("loading");
  const [problem, setProblem] = useState("");

  useEffect(() => {
    let here = true;
    const find = async (): Promise<State> => {
      if (!canPush()) return "unsupported";
      if (Notification.permission === "denied") return "blocked";
      return (await current()) ? "on" : "off";
    };
    find().catch(() => "unsupported" as const).then((s) => here && setState(s));
    return () => void (here = false);
  }, []);

  if (!KEY || !me || state === "loading") return null;

  async function turnOn() {
    setState("busy");
    setProblem("");
    try {
      if ((await Notification.requestPermission()) !== "granted") return setState(Notification.permission === "denied" ? "blocked" : "off");
      await navigator.serviceWorker.register("/sw.js");
      const worker = await navigator.serviceWorker.ready;
      const device = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: KEY });
      const answer = await send("POST", device);
      if (!answer.ok) {
        await device.unsubscribe();
        throw new Error();
      }
      setState("on");
    } catch {
      setProblem("That didn’t work. Please try again.");
      setState("off");
    }
  }

  async function turnOff() {
    setState("busy");
    const device = await current().catch(() => null);
    if (device) {
      await send("DELETE", { endpoint: device.endpoint }).catch(() => null);
      await device.unsubscribe().catch(() => null);
    }
    setState("off");
  }

  return (
    <section className="slot flex flex-wrap items-center gap-4 p-4">
      <PixelIcon name="bell" className="size-7 text-amber" />
      <div className="min-w-0 flex-1 basis-56 leading-snug">
        <h2 className="font-semibold">Notifications on this device</h2>
        <p className="text-sm text-muted" role="status">
          {problem ||
            (state === "unsupported" ? "This browser can’t show them. On an iPhone, add AlgoBlocks to the Home Screen first."
              : state === "blocked" ? "They are blocked. Allow them in your browser’s settings for this site."
              : state === "on" ? "You’ll hear about new events and important news." : "Hear about new events and important news.")}
        </p>
      </div>
      {(state === "off" || state === "busy") && <button type="button" onClick={turnOn} disabled={state === "busy"} className="btn btn-main">Turn on</button>}
      {state === "on" && <button type="button" onClick={turnOff} className="btn">Turn off</button>}
    </section>
  );
}

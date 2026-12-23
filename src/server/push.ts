import "server-only";
import { sendNotification } from "web-push";
import { serverDb } from "./db";
import { isPushAddress } from "./pushHosts";

const PAGE = 500;
const AT_ONCE = 50;

export const pushReady = () => Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT);

interface Device {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** Sends a notification to every device that asked for them. */
export async function sendPush(message: { title: string; body: string; url: string }) {
  const db = serverDb();
  const payload = JSON.stringify(message);
  const vapidDetails = { subject: process.env.VAPID_SUBJECT!, publicKey: process.env.VAPID_PUBLIC_KEY!, privateKey: process.env.VAPID_PRIVATE_KEY! };
  const gone: string[] = [];
  let sent = 0;
  let failed = 0;

  async function send({ endpoint, p256dh, auth }: Device) {
    if (!isPushAddress(endpoint)) return void gone.push(endpoint);
    try {
      await sendNotification({ endpoint, keys: { p256dh, auth } }, payload, { vapidDetails, TTL: 86_400, timeout: 8000 });
      sent += 1;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) gone.push(endpoint);
      else failed += 1;
    }
  }

  // Pages follow the address, so deleting or adding devices can't skip any.
  for (let after = ""; ; ) {
    const { data, error } = await db.from("push_subscriptions").select("endpoint, p256dh, auth").gt("endpoint", after).order("endpoint").limit(PAGE);
    if (error) throw new Error(`Reading devices failed: ${error.message}`);
    const devices = data as Device[];
    for (let i = 0; i < devices.length; i += AT_ONCE) await Promise.all(devices.slice(i, i + AT_ONCE).map(send));
    if (devices.length < PAGE) break;
    after = devices[devices.length - 1].endpoint;
  }
  for (let i = 0; i < gone.length; i += AT_ONCE) await db.from("push_subscriptions").delete().in("endpoint", gone.slice(i, i + AT_ONCE));
  return { sent, failed, removed: gone.length };
}

import { expect, it } from "vitest";
import { isPushAddress } from "./pushHosts";

it.each([
  "https://fcm.googleapis.com/fcm/send/abc", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://web.push.apple.com/x", "https://wns2-pn1p.notify.windows.com/w/?token=x",
])("allows %s", (url) => expect(isPushAddress(url)).toBe(true));

it.each([
  "http://fcm.googleapis.com/x", "https://169.254.169.254/latest", "https://localhost/x", "https://fcm.googleapis.com.evil.example/x",
  "https://evil.example/fcm.googleapis.com", "https://fcm.googleapis.com@evil.example/", "https://fcm.googleapis.com:8443/", "nonsense",
])("refuses %s", (url) => expect(isPushAddress(url)).toBe(false));

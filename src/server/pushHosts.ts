/**
 * The server sends requests to addresses that players give it. Only the real
 * push services are allowed, so nobody can point it at something else.
 */
const HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/];

export function isPushAddress(address: string): boolean {
  try {
    const { protocol, hostname, port, username } = new URL(address);
    return protocol === "https:" && !port && !username && HOSTS.some((h) => h.test(hostname));
  } catch {
    return false;
  }
}

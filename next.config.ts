import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";

/**
 * Players' programs run in our own interpreter, so `eval` stays blocked. Pages
 * are fully static, which rules out nonces: Next.js needs inline scripts.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${dev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Safe to show in the browser. Everything secret is read in src/server only.
  env: {
    ACCOUNTS_OPEN: process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY ? "yes" : "",
    PUSH_KEY: process.env.VAPID_PUBLIC_KEY ?? "",
  },
  // Level files are read from disk to check solutions.
  outputFileTracingIncludes: { "/api/solves": ["./src/levels/packs/**/*.json"], "/admin": ["./src/levels/packs/**/*.json"] },
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
  headers: async () => [
    { source: "/:path*", headers: securityHeaders },
    { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
  ],
};

export default nextConfig;

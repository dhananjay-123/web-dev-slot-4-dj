/** Runs `next <command>` together with the local stand-in for Supabase. */
import { spawn } from "node:child_process";
import path from "node:path";

const env = path.join(import.meta.dirname, "../supabase/local.env");
process.loadEnvFile(env);
await import("./local-platform.mjs");
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", ...process.argv.slice(2)], { stdio: "inherit" });
next.on("exit", (code) => process.exit(code ?? 0));

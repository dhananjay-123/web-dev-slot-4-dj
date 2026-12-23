import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    include: ["src/**/*.test.ts", "supabase/**/*.test.ts"],
    coverage: {
      include: ["src/engine/**", "src/blocks/convert.ts", "src/levels/**/*.ts", "src/lib/**"],
      thresholds: { "src/engine/**": { lines: 95, branches: 90 } },
    },
  },
});

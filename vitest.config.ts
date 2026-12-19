import { defineConfig } from "vitest/config";

export default defineConfig({
  // Next provides this build-time boundary; tests exercise the server modules in Node.
  resolve: { alias: { "server-only": new URL("./tests/server-only.ts", import.meta.url).pathname } },
  test: { globalSetup: "./tests/fixtures/setup.mjs", environment: "node", include: ["tests/**/*.test.{ts,tsx}"] },
});

import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Editor tests: the real editor page opens in jsdom and is clicked and
 * typed into like a user would. Unit tests stay in node:test (scripts/test.mjs).
 */
const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      // next/font only works with Next's compiler; tests get an empty loader.
      { find: "next/font/google", replacement: `${root}tests/editor/stubs/next-font.ts` },
      { find: /^@\//, replacement: root },
    ],
  },
  test: {
    environment: "jsdom",
    include: ["tests/editor/**/*.test.tsx"],
    setupFiles: ["tests/editor/setup.ts"],
    testTimeout: 20000,
  },
});

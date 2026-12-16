import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Editör testleri: gerçek editör sayfası jsdom'da açılıyor, kullanıcı gibi
 * tıklanıp yazılıyor. Birim testler node:test'te kalıyor (scripts/test.mjs).
 */
const kok = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      // next/font yalnızca Next'in derleyicisiyle çalışıyor; testte boş bir yükleyici.
      { find: "next/font/google", replacement: `${kok}tests/editor/stubs/next-font.ts` },
      { find: /^@\//, replacement: kok },
    ],
  },
  test: {
    environment: "jsdom",
    include: ["tests/editor/**/*.test.tsx"],
    setupFiles: ["tests/editor/setup.ts"],
    testTimeout: 20000,
  },
});

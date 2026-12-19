import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig{{fontProviderImport}} } from "astro/config";
import { readFileSync } from "node:fs";

/**
 * A value from the .env files, in the same order as Vite: most specific to
 * most general, first one found.
 * Used instead of importing the `vite` package: vite is not a direct dependency
 * of this project, so pnpm or Yarn PnP could not find it. While `astro dev`
 * runs, the development files (.env.development) are read; before, the
 * production file was read.
 */
function fromEnvFile(name) {
  const mod = process.argv.includes("dev") ? "development" : "production";
  for (const file of [`.env.${mod}.local`, `.env.${mod}`, ".env.local", ".env"]) {
    let text;
    try {
      text = readFileSync(file, "utf8");
    } catch {
      continue;
    }
    for (const line of text.split(/\r?\n/)) {
      const m = /^\s*(?:export\s+)?([\w.]+)\s*=\s*(.*)$/.exec(line);
      if (m && m[1] === name) return m[2].trim().replace(/^(["'])(.*)\1$/, "$2");
    }
  }
  return undefined;
}

/**
 * The public address — SINGLE SOURCE. The sitemap, robots.txt, canonical
 * addresses and JSON-LD use it (import.meta.env.SITE in pages).
 *
 * The default is the address entered in the editor. If SITE_URL is set,
 * that wins: in .env (this computer only, not committed to git) or in your
 * hosting platform's environment variables (Vercel, Netlify). An empty
 * value is ignored; an address written without a scheme ("example.org")
 * gets https:// in front.
 */
const raw = process.env.SITE_URL?.trim() || fromEnvFile("SITE_URL")?.trim() || {{siteUrlJs}};
const SITE_URL = (/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).replace(/\/+$/, "");

// Stop on an invalid address with a clear error.
let path;
try {
  path = new URL(SITE_URL);
} catch {
  throw new Error(`[site] Invalid public address: "${raw}". Set SITE_URL like https://example.org.`);
}
// Warn when building with the placeholder address: the sitemap and share
// cards would show it.
if (path.hostname === "example.com" && process.argv.includes("build")) {
  console.warn(
    "[site] The public address is still example.com. Set SITE_URL on your hosting platform, " +
      "or the sitemap and share cards will show the wrong address.",
  );
}

export default defineConfig({
  site: SITE_URL,
  // "/about" → dist/about.html: addresses have no trailing slash, the same
  // as the canonical addresses.
  trailingSlash: "never",
  build: { format: "file" },
  // Blocks are React components. Pages are turned into plain HTML at build
  // time; only a block given a client: directive ships JavaScript.
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
{{fontConfig}}});

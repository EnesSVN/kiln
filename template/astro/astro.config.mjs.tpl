import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig{{fontProviderImport}} } from "astro/config";
import { loadEnv } from "vite";

/**
 * Yayın adresi — TEK KAYNAK. .env içindeki SITE_URL'den okunur; site
 * haritası, robots.txt, kanonik adresler ve JSON-LD bunu kullanır
 * (sayfalarda import.meta.env.SITE).
 */
const { SITE_URL } = loadEnv(process.env.NODE_ENV ?? "production", process.cwd(), "");

export default defineConfig({
  site: (SITE_URL || "https://example.com").replace(/\/$/, ""),
  // "/hakkimizda" → dist/hakkimizda.html: adresler sonda eğik çizgisiz,
  // kanonik adreslerle aynı.
  trailingSlash: "never",
  build: { format: "file" },
  // Bloklar React bileşeni. Sayfalar build'de düz HTML'e çevriliyor;
  // tarayıcıya yalnızca client: yönergesi verilen blok JavaScript taşıyor.
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
{{fontConfig}}});

import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig{{fontProviderImport}} } from "astro/config";
import { loadEnv } from "vite";

/**
 * Yayın adresi — TEK KAYNAK. Site haritası, robots.txt, kanonik adresler ve
 * JSON-LD bunu kullanır (sayfalarda import.meta.env.SITE).
 *
 * Varsayılan, editörde girilen adres. SITE_URL tanımlıysa o kullanılır:
 * .env'de (yalnızca bu bilgisayar, git'e girmez) ya da barındırma
 * platformunun ortam değişkenlerinde (Vercel, Netlify). Boş değer yok
 * sayılır; şemasız yazılan adresin ("ornek.com") başına https:// eklenir.
 */
const env = loadEnv(process.env.NODE_ENV ?? "production", process.cwd(), "");
const ham = (env.SITE_URL ?? "").trim() || {{siteUrlJs}};
const SITE_URL = (/^https?:\/\//i.test(ham) ? ham : `https://${ham}`).replace(/\/+$/, "");

// Geçersiz adres anlaşılır bir hatayla dursun.
let adres;
try {
  adres = new URL(SITE_URL);
} catch {
  throw new Error(`[site] Invalid public address: "${ham}". Set SITE_URL like https://example.org.`);
}
// Yer tutucu adresle derleme alınırsa uyar: site haritası ve paylaşım
// kartları bu adresi gösterir.
if (adres.hostname === "example.com" && process.argv.includes("build")) {
  console.warn(
    "[site] The public address is still example.com. Set SITE_URL on your hosting platform, " +
      "or the sitemap and share cards will show the wrong address.",
  );
}

export default defineConfig({
  site: SITE_URL,
  // "/hakkimizda" → dist/hakkimizda.html: adresler sonda eğik çizgisiz,
  // kanonik adreslerle aynı.
  trailingSlash: "never",
  build: { format: "file" },
  // Bloklar React bileşeni. Sayfalar build'de düz HTML'e çevriliyor;
  // tarayıcıya yalnızca client: yönergesi verilen blok JavaScript taşıyor.
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
{{fontConfig}}});

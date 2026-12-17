import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig{{fontProviderImport}} } from "astro/config";
import { readFileSync } from "node:fs";

/**
 * .env dosyalarından bir değer, Vite ile aynı sırayla: en özelden en
 * genele, ilk bulunan. `vite`
 * paketini import etmek yerine: vite bu projenin doğrudan bağımlılığı değil,
 * pnpm ya da Yarn PnP'de bulunamıyordu. `astro dev` çalışırken geliştirme
 * dosyaları (.env.development) okunuyor, eskiden üretim dosyası okunuyordu.
 */
function envDosyasindan(ad) {
  const mod = process.argv.includes("dev") ? "development" : "production";
  for (const dosya of [`.env.${mod}.local`, `.env.${mod}`, ".env.local", ".env"]) {
    let metin;
    try {
      metin = readFileSync(dosya, "utf8");
    } catch {
      continue;
    }
    for (const satir of metin.split(/\r?\n/)) {
      const m = /^\s*(?:export\s+)?([\w.]+)\s*=\s*(.*)$/.exec(satir);
      if (m && m[1] === ad) return m[2].trim().replace(/^(["'])(.*)\1$/, "$2");
    }
  }
  return undefined;
}

/**
 * Yayın adresi — TEK KAYNAK. Site haritası, robots.txt, kanonik adresler ve
 * JSON-LD bunu kullanır (sayfalarda import.meta.env.SITE).
 *
 * Varsayılan, editörde girilen adres. SITE_URL tanımlıysa o kullanılır:
 * .env'de (yalnızca bu bilgisayar, git'e girmez) ya da barındırma
 * platformunun ortam değişkenlerinde (Vercel, Netlify). Boş değer yok
 * sayılır; şemasız yazılan adresin ("ornek.com") başına https:// eklenir.
 */
const ham = process.env.SITE_URL?.trim() || envDosyasindan("SITE_URL")?.trim() || {{siteUrlJs}};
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

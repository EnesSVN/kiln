/**
 * Yayın adresi — TEK KAYNAK.
 *
 * sitemap.ts, robots.ts ve metadata.metadataBase buradan okur. Önceden
 * adres iki ayrı dosyada sabit yazılıydı; biri güncellenip diğeri unutulunca
 * site "example.com" diyen bir sitemap yayınlıyordu.
 *
 * Varsayılan, editörde girilen adres. NEXT_PUBLIC_SITE_URL tanımlıysa o
 * kullanılır: .env.local'da (yalnızca bu bilgisayar, git'e girmez) ya da
 * barındırma platformunun ortam değişkenlerinde (Vercel, Netlify). Boş
 * değer yok sayılır; şemasız yazılan adresin ("ornek.com") başına https://
 * eklenir.
 */
const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim() || {{siteUrlJs}};

export const SITE_URL = (/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).replace(/\/+$/, "");

// Geçersiz adres anlaşılır bir hatayla dursun: new URL() derlemeyi yalnızca
// "Invalid URL" diyerek düşürüyor, hangi değerin bozuk olduğu görünmüyor.
let path: URL;
try {
  path = new URL(SITE_URL);
} catch {
  throw new Error(`[site] Invalid public address: "${raw}". Set NEXT_PUBLIC_SITE_URL like https://example.org.`);
}

// Yer tutucu adresle yayın derlemesi alınırsa uyar: site haritası, kanonik
// adresler ve paylaşım kartları bu adresi gösterir.
if (process.env.NODE_ENV === "production" && path.hostname === "example.com") {
  console.warn(
    "[site] The public address is still example.com. Set NEXT_PUBLIC_SITE_URL on your hosting platform, " +
      "or the sitemap and share cards will show the wrong address.",
  );
}

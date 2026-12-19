/**
 * Editör (yayın adresi alanının uyarısı) ve dışa aktarma (lib/export-core.mjs)
 * aynı kuralı kullanıyor. Ayrı dosya, çünkü editör açılırken dışa aktarma
 * kodunun tamamı yüklenmiyor; yalnızca ilk indirmede geliyor.
 */

/**
 * Sitenin yayın adresi, editörde yazıldığı gibi → kullanılabilir biçim.
 * "ornek.com" → "https://ornek.com"; sondaki eğik çizgi atılır. Boş ya da
 * geçersizse null: çağıran yer tutucuya düşer, editör uyarı gösterir.
 * Yol, sorgu ve çapa kabul edilmiyor; site kökte yayınlanıyor.
 */
export function siteUrl(raw) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const text = raw.trim();
  const full = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  let url;
  try {
    url = new URL(full);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (!url.hostname.includes(".") && url.hostname !== "localhost") return null;
  if (url.username || url.password || url.search || url.hash || url.pathname !== "/") return null;
  return url.origin;
}

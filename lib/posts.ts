import type { Image, Page, PostSummary } from "./types";

/**
 * Blog yazılarının listesi — yazı sayfalarından üretiliyor.
 *
 * Yazı ayrı bir veri değil, `post` alanı dolu bir sayfa: kendi adresi,
 * başlığı ve açıklaması var, blokları her sayfa gibi düzenleniyor. Liste
 * bloğu ("Blog yazıları") ve yazı başlığı bloğu bu özetleri Render'dan
 * alıyor; site.json'a ikinci bir kopya yazılmıyor.
 *
 * Kapak görseli yazının "Yazı başlığı" bloğundaki kapaktan geliyor, yani
 * kullanıcı görseli bir kez seçiyor.
 *
 * @param href  yazının adresi; önizleme kendi adreslerini veriyor.
 */
export function postSummaries(
  pages: Page[],
  href: (slug: string) => string = (slug) => `/${slug}`,
): PostSummary[] {
  return pages
    .filter((p) => p.slug && p.post)
    .map((p) => {
      const excerpt = p.description?.trim();
      const coverImage = coverOf(p);
      return {
        slug: p.slug,
        href: href(p.slug),
        title: p.title,
        date: p.post!.date,
        ...(excerpt ? { excerpt } : {}),
        ...(coverImage ? { cover: coverImage } : {}),
      };
    })
    // En yeni üstte; aynı gün yazılanlar sayfa sırasını koruyor.
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

function coverOf(page: Page): Image | undefined {
  const title = page.nodes.find((n) => n.type === "PostHeader");
  const cover = title?.props.cover as Partial<Image> | undefined;
  if (!cover || typeof cover.src !== "string" || !cover.src.trim()) return undefined;
  return cover as Image;
}

/**
 * "2026-03-14" -> "14 Mart 2026" / "March 14, 2026".
 *
 * Saat dilimi UTC: tarih saatsiz yazılıyor; yerel saatle çözülseydi
 * UTC'nin gerisindeki bir sunucuda bir gün önceye kayardı.
 */
export function formatDate(date: string, lang?: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return date;
  try {
    return new Intl.DateTimeFormat(lang || "en", { dateStyle: "long", timeZone: "UTC" }).format(d);
  } catch {
    return date;
  }
}

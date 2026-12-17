import { data } from "./content";
import { ogCard } from "./og-card";

/**
 * Ana sayfanın sosyal medya kartı — sitenin başlığı ve açıklamasıyla.
 *
 * Ayrı bir görsel dosyası tutmak yerine çiziliyor: başlığı değiştirince
 * kart da değişir, senkron tutulacak ikinci bir varlık olmaz.
 *
 * Kendi görselinizi kullanmak için content/site.json'da meta.ogImage
 * (bütün site) ya da sayfanın ogImage alanını doldurun; o zaman bu kartın
 * yerine o görsel paylaşılır.
 */
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = {{titleJs}};

export default function OpengraphImage() {
  return ogCard(data.meta.title, data.meta.description, size);
}

import type { Animation } from "./types";

/**
 * Kart/şerit listelerinde sıralı beliriş.
 *
 * Her öğeye kendi --delay'ini verir. Kaydırma tetiğinde görünürlük
 * <Reveal>'dan gelir: `[data-visible] [data-anim]` kuralı içerideki öğeleri
 * açar. "Sayfa açılınca" tetiğinde öğe kendi CSS animasyonuyla açılır.
 * Ek JS yok.
 */
export function staggerProps(
  anim: Animation | undefined,
  index: number,
): { "data-anim"?: string; "data-trigger"?: string; style?: React.CSSProperties } {
  if (!anim || anim.type === "none") return {};

  return {
    "data-anim": anim.type,
    /*
      "Sayfa açılınca" tetiğinde öğe kendi CSS animasyonuyla açılmalı.
      Önceden öğe yalnız data-anim taşıyordu: .js [data-anim] onu gizliyor,
      açan tek kural [data-visible] [data-anim] ise load'da hiç devreye
      girmiyordu (data-visible yalnız kaydırma gözlemcisinden geliyor).
      Kartlar, SSS ve fiyatlar yayında görünmez kalıyordu.
      Kaydırma tetiğinde nitelik bilerek YOK: öğeler ayrı ayrı gözlenmesin,
      üstteki <Reveal> görünür olunca hepsi birlikte sırayla açılsın.
    */
    ...(anim.trigger === "load" ? { "data-trigger": "load" } : {}),
    style: {
      "--d": `${anim.duration}ms`,
      "--delay": `${anim.delay + index * anim.stagger}ms`,
    } as React.CSSProperties,
  };
}

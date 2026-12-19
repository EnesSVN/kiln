import { bt } from "./block-text";
import type { Image } from "./types";

/**
 * Görsel — kural 7'yi tek yerde uygular: alt zorunlu, lazy varsayılan.
 *
 * src boşken kırık görsel simgesi yerine yer tutucu çiziyor. Editörde
 * yeni blok eklendiğinde adres henüz girilmemiş oluyor; kırık simge
 * kullanıcıya bir şeyin bozulduğunu düşündürüyordu.
 *
 * width/height ZORUNLU. Gerçek piksel ölçüsü değil, bloğun dayattığı
 * oran: yerleşimi CSS (aspect-*) yapıyor, öznitelikler yalnızca tarayıcıya
 * "bu kutu şu oranda" diyor. Olmadığında görsel inene kadar yükseklik sıfır
 * kalıp altındaki her şeyi zıplatıyordu (CLS).
 */
/** Blok kabının en geniş hâli (lib/styles.ts `container`). */
const CAP = 1200;

/**
 * Gallery ve Team ızgarası için `sizes`: telefonda tek sütun, 640'tan sonra
 * iki, 1024'ten sonra `sutun` kadar. Kap 1200 pikselde durduğu için geniş
 * ekranda görsel genişliği piksel olarak sabit. Eskiden telefonda yarım
 * ekran diyordu: tarayıcı küçük basamağı indirip tam genişlikte gösteriyor,
 * görsel bulanık çıkıyordu.
 */
export function gridSizes(columns: number): string {
  if (columns <= 2) return `(min-width: ${CAP}px) ${CAP / 2}px, (min-width: 640px) 50vw, 100vw`;
  return `(min-width: ${CAP}px) ${Math.round(CAP / columns)}px, (min-width: 1024px) ${Math.round(100 / columns)}vw, (min-width: 640px) 50vw, 100vw`;
}

/**
 * Odak noktasını object-position değerine çevirir. Orta (50/50) ya da
 * geçersiz değerde undefined: tarayıcının varsayılanı zaten orta, çıktıya
 * gereksiz bir style yazılmasın.
 */
export function focusPosition(focus?: Image["focus"]): string | undefined {
  if (!focus) return undefined;
  const x = Number(focus.x);
  const y = Number(focus.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return undefined;
  const round1 = (n: number) => Math.round(Math.min(100, Math.max(0, n)) * 10) / 10;
  const [ox, oy] = [round1(x), round1(y)];
  if (ox === 50 && oy === 50) return undefined;
  return `${ox}% ${oy}%`;
}

export function Media({
  image,
  className,
  width,
  height,
  sizes,
  eager = false,
  lang,
}: {
  image?: Image;
  className: string;
  /** Bloğun dayattığı oran — örn. 16/9 için 1600x900. */
  width: number;
  height: number;
  /**
   * Görselin sayfada kapladığı genişlik. srcset'in işe yaraması için şart:
   * tarayıcı hangi basamağı indireceğine buna bakarak karar veriyor.
   * Blok kendi yerleşimini bildiği için değeri o veriyor.
   */
  sizes?: string;
  /** Hero gibi ilk ekranda görünen görseller için. */
  eager?: boolean;
  /** Sitenin dili — yer tutucu metni için. */
  lang?: string;
}) {
  if (!image?.src) {
    /*
      Yer tutucu metni bt()'den geliyor — CSS'ten DEĞİL.

      Önce :lang() ile CSS ::after basıyordu. İki mekanizma iki farklı
      cevap veriyordu: tuvalin iframe'i lang="en" olduğu için editörde
      "No image", çıktıda (lang="tr") "Görsel eklenmedi" görünüyordu.
      Aynı sınıf metin artık tek yoldan, bloklara geçen lang ile.

      role="img" YOK: adres girilmemiş bir görsel içerik değil, yazım
      sırasında kalan bir boşluk. Ekran okuyucuya bildirecek bir şey yok.

      Metin yalnızca studio'da görünüyor: indirilen sitenin globals.css'i
      onu gizliyor. Yayındaki ziyaretçi "Görsel eklenmedi" yazısı değil,
      sade bir kutu görüyor; yerleşim bozulmasın diye kutu kalıyor.
    */
    return (
      <div
        aria-hidden="true"
        style={{ aspectRatio: `${width} / ${height}` }}
        className={`${className} kiln-img-empty grid place-items-center bg-[var(--c-surface)] text-[length:var(--fs-body)] text-[color:var(--c-muted)]`}
      >
        <span className="kiln-img-empty-text">{bt(lang, "noImage")}</span>
      </div>
    );
  }

  // Studio'da yüklenen fotoğraflarda üç basamak var; adresle bağlanan ya da
  // SVG olan görsellerde yok — o zaman tek kaynakla eski davranış sürüyor.
  const srcSet = image.sources?.length
    ? image.sources.map((s) => `${s.src} ${s.w}w`).join(", ")
    : undefined;

  const focusPos = focusPosition(image.focus);

  return (
    <img
      src={image.src}
      srcSet={srcSet}
      sizes={srcSet ? (sizes ?? "100vw") : undefined}
      alt={image.alt}
      width={width}
      height={height}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
      className={className}
      style={focusPos ? { objectPosition: focusPos } : undefined}
    />
  );
}

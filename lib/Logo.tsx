import { logoLink } from "./styles";
import type { Image } from "./types";

/**
 * Menü bloklarının logosu: görsel, yazı ya da ikisi birden.
 *
 * Görsel yoksa eskisi gibi yalnızca yazı. Görsel varsa yazı varsayılan
 * olarak gizli (logolar çoğu zaman adı zaten taşıyor) ama alt metni yoksa
 * yazı alt metin olarak okunuyor: ekran okuyucu yine sitenin adını duyuyor.
 *
 * Logonun oranı bilinmiyor (yatay, kare, simge...). Bu yüzden yalnızca
 * yüksekliği veriliyor, genişlik görselin kendi oranından geliyor. Sayfanın
 * en üstünde durduğu için geç yükleme YOK (CLAUDE.md kural 7'nin istisnası).
 */

export type LogoProps = {
  logo?: string;
  logoImage?: Image;
  /** Logo görselinin yüksekliği, piksel. Verilmezse 32. */
  logoHeight?: number;
  /** Görsel varken yazı da görünsün mü. */
  logoText?: boolean;
};

/** Görsel ya da yazıdan biri varsa logo çizilir. */
export function hasLogo({ logo, logoImage }: LogoProps): boolean {
  return Boolean(logo || logoImage?.src);
}

export function LogoContent({ logo, logoImage, logoHeight, logoText }: LogoProps) {
  if (!logoImage?.src) return <>{logo}</>;
  const h = typeof logoHeight === "number" && Number.isFinite(logoHeight)
    ? Math.min(160, Math.max(16, Math.round(logoHeight)))
    : 32;
  const srcSet = logoImage.sources?.length
    ? logoImage.sources.map((s) => `${s.src} ${s.w}w`).join(", ")
    : undefined;
  const withText = Boolean(logoText && logo);
  return (
    <span className="inline-flex items-center gap-[var(--space)]">
      <img
        src={logoImage.src}
        srcSet={srcSet}
        sizes={srcSet ? `${h * 6}px` : undefined}
        // Yazı da görünüyorsa görsel süs: ad iki kez okunmasın.
        alt={withText ? "" : logoImage.alt || logo || ""}
        decoding="async"
        style={{ height: `${h}px` }}
        className="block w-auto max-w-[min(60vw,320px)] object-contain"
      />
      {withText ? <span>{logo}</span> : null}
    </span>
  );
}

/** Bağlantılı logo (menünün solu ya da ortası). */
export function Logo({ href, ...props }: LogoProps & { href?: string }) {
  if (!hasLogo(props)) return null;
  return (
    <a href={(typeof href === "string" && href.trim()) || "/"} className={logoLink}>
      <LogoContent {...props} />
    </a>
  );
}

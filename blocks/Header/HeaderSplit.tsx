import { bt } from "@/lib/block-text";
import { gorunenBaglantilar } from "@/lib/link";
import { Logo, type LogoProps } from "@/lib/Logo";
import { MenuPanel, MenuTrigger, menuIds } from "@/lib/MobileMenu";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { btnPrimary, container, navLink } from "@/lib/styles";
import type { Animation, Link, Responsive, WithNodeId } from "@/lib/types";

/* Adresi boş bağlantı BASILMAZ. href="" tıklanınca sayfayı yeniden
   yüklüyor: kullanıcı ölü bir düğmeye basıp hiçbir şey olmadığını
   sanıyordu. Etiket varsa ama adres yoksa bağlantı hiç çıkmıyor. */

export type HeaderSplitProps = Omit<LogoProps, "logo"> & {
  /**
   * Bölüm kimliği — HTML id niteliği. Sayfa içi çapa bağlantıları
   * (#hizmetler) buna bağlanır. Verilmezse blok kendi kimliğini üretir.
   */
  anchorId?: string;
  logo: string;
  /**
   * Logoya tıklayınca gidilen adres. Verilmezse ana sayfa ("/"): çok
   * sayfalı sitede ziyaretçi alt sayfadan logoyla ana sayfaya döner.
   * Studio önizlemesi bu adresi kendi önizleme adresine çeviriyor.
   */
  logoHref?: string;
  links: Link[];
  /** Etiketi boşsa buton çıkmaz. */
  cta?: Link;
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** Sitenin dili; Render veriyor. Sabit metinler için. */
  lang?: string;
  /** Editör tuvali gibi istemcide çizilen yerlerde menü betiği basılmaz. */
  istemciCizimi?: boolean;
};

/**
 * Header — Bölünmüş: solda logo, sağda nav + CTA butonu.
 *
 * Mobil menü üç başlıkta da ortak: lib/MobileMenu.tsx.
 */
export function HeaderSplit({
  anchorId,
  id,
  logo,
  logoHref,
  logoImage,
  logoHeight,
  logoText,
  links,
  cta,
  padding,
  animation,
  lang,
  istemciCizimi,
}: WithNodeId<HeaderSplitProps>) {
  const ids = menuIds(id);
  const headerId = anchorId || `kiln-basi-${id ?? "header"}`;

  return (
    <header
      id={headerId}
      className={`border-b border-[var(--c-border)] bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-band)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className={container}>
        <div className="flex items-center justify-between gap-[var(--space-lg)]">
          <Logo href={logoHref} logo={logo} logoImage={logoImage} logoHeight={logoHeight} logoText={logoText} />

          {/* Masaüstü — nav + CTA tek satır. 768'de sıkışıyordu, eşik lg. */}
          <div className="hidden items-center gap-[var(--space-lg)] lg:flex">
            <nav aria-label={bt(lang, "mainMenu")}>
              <ul className="flex flex-wrap items-center gap-x-[var(--space-lg)] gap-y-[var(--space)]">
                {gorunenBaglantilar(links).map((link) => (
                  <li key={link.href + link.label}>
                    <a href={link.href} className={navLink}>
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            {cta?.label && cta.href ? (
              <a href={cta.href} className={btnPrimary}>
                {cta.label}
              </a>
            ) : null}
          </div>

          <MenuTrigger panelId={ids.panel} lang={lang} />
        </div>
      </Reveal>

      {/* Panel Reveal'ın DIŞINDA — gerekçe lib/MobileMenu.tsx'te. */}
      <MenuPanel ids={ids} logo={logo} logoGorsel={{ logoImage, logoHeight, logoText }} links={links} cta={cta} lang={lang} betik={!istemciCizimi} />
    </header>
  );
}

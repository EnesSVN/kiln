import { bt } from "@/lib/block-text";
import { gorunenBaglantilar } from "@/lib/link";
import { Logo, type LogoProps } from "@/lib/Logo";
import { MenuPanel, MenuTrigger, menuIds } from "@/lib/MobileMenu";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { container, navLink } from "@/lib/styles";
import type { Animation, Link, Responsive, WithNodeId } from "@/lib/types";

/* Adresi boş bağlantı BASILMAZ. href="" tıklanınca sayfayı yeniden
   yüklüyor: kullanıcı ölü bir düğmeye basıp hiçbir şey olmadığını
   sanıyordu. Etiket varsa ama adres yoksa bağlantı hiç çıkmıyor. */

export type HeaderMinimalProps = Omit<LogoProps, "logo"> & {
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
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** Sitenin dili; Render veriyor. Sabit metinler için. */
  lang?: string;
  /** Editör tuvali gibi istemcide çizilen yerlerde menü betiği basılmaz. */
  istemciCizimi?: boolean;
};

/**
 * Header — Minimal: solda logo, sağda düz bağlantılar. JS yok.
 *
 * Mobilde (lg altı) bağlantılar tam ekran menüye taşınır — üç başlık bloğu
 * da aynı deseni kullanıyor, bkz. lib/MobileMenu.tsx.
 */
export function HeaderMinimal({
  anchorId,
  id,
  logo,
  logoHref,
  logoImage,
  logoHeight,
  logoText,
  links,
  padding,
  animation,
  lang,
  istemciCizimi,
}: WithNodeId<HeaderMinimalProps>) {
  const ids = menuIds(id);
  // Kimlik her zaman basılıyor: kullanıcı çapa vermediyse blok kendisininkini
  // üretiyor. Logo eskiden buraya bağlanıyordu; bu adrese verilmiş sayfa
  // içi bağlantılar kırılmasın diye kimlik yerinde kalıyor.
  const headerId = anchorId || `kiln-basi-${id ?? "header"}`;

  return (
    // Header ince bir şerit: section değil band padding'ini devralır.
    <header
      id={headerId}
      className={`border-b border-[var(--c-border)] bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-band)]" : resp(padding, "p")}`}
    >
      <Reveal
        anim={animation}
        className={`${container} flex items-center justify-between gap-x-[var(--space-lg)] gap-y-[var(--space)]`}
      >
        <Logo href={logoHref} logo={logo} logoImage={logoImage} logoHeight={logoHeight} logoText={logoText} />

        <nav aria-label={bt(lang, "mainMenu")} className="hidden lg:block">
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

        <MenuTrigger panelId={ids.panel} lang={lang} />
      </Reveal>

      {/* Panel Reveal'ın DIŞINDA: animasyonlu sarmalayıcı yığın bağlamı
          yaratıp fixed paneli kendi kutusuna hapsediyor. */}
      <MenuPanel ids={ids} logo={logo} logoGorsel={{ logoImage, logoHeight, logoText }} links={links} lang={lang} betik={!istemciCizimi} />
    </header>
  );
}

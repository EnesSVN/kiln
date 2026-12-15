import { staggerProps } from "@/lib/anim";
import { resp } from "@/lib/responsive";
import { Media } from "@/lib/Media";
import { Reveal } from "@/lib/Reveal";
import { container } from "@/lib/styles";
import type { Animation, Image, Responsive } from "@/lib/types";

export type LogoStripProps = {
  /**
   * Bölüm kimliği — HTML id niteliği. Sayfa içi çapa bağlantıları
   * (#hizmetler) buna bağlanır. Boşsa nitelik hiç basılmaz.
   */
  anchorId?: string;
  /** Şeridin üstündeki kısa etiket: "Birlikte çalıştığımız firmalar". */
  title?: string;
  /** alt metni firmanın adı olmalı — logo bir metnin yerini tutuyor. */
  logos: { image: Image; href?: string }[];
  /** Verilmezse temanın yoğunluk ayarından gelir (ince şerit boşluğu). */
  padding?: Responsive<number>;
  animation?: Animation;
  /** Sitenin dili; Render veriyor. Sabit metinler için. */
  lang?: string;
};

/**
 * Logo şeridi — müşteri ya da iş ortağı logoları, tek satırda.
 *
 * İnce bant: boşluk --pad-band'dan geliyor, bölüm boşluğundan değil.
 * Logolar yüksekliğe göre hizalanıyor (genişlik serbest), çünkü logoların
 * oranı birbirinden çok farklı; sabit kutu uzun logoları küçültür.
 * Renkleri değiştirilmiyor (gri filtre yok): logo firmanın kendi rengi.
 */
export function LogoStrip({ anchorId, title, logos, padding, animation, lang }: LogoStripProps) {
  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-band)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className={`${container} flex flex-col items-center gap-[var(--space-lg)]`}>
        {title ? (
          <p className="text-center text-[length:var(--fs-body)] text-[color:var(--c-muted)]">{title}</p>
        ) : null}
        <ul className="flex flex-wrap items-center justify-center gap-x-[calc(var(--space-lg)*1.5)] gap-y-[var(--space-lg)]">
          {logos.map((logo, i) => {
            const gorsel = (
              <Media
                image={logo.image}
                lang={lang}
                className="h-10 w-auto max-w-[160px] object-contain"
                width={160}
                height={40}
                sizes="160px"
              />
            );
            return (
              <li key={(logo.image?.src ?? "") + i} {...staggerProps(animation, i)}>
                {logo.href ? (
                  <a href={logo.href} className="inline-flex min-h-[44px] items-center transition-opacity hover:opacity-80">
                    {gorsel}
                  </a>
                ) : (
                  gorsel
                )}
              </li>
            );
          })}
        </ul>
      </Reveal>
    </section>
  );
}

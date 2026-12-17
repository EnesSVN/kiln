import { staggerProps } from "@/lib/anim";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { container, heading } from "@/lib/styles";
import type { Animation, Responsive } from "@/lib/types";

export type PriceListProps = {
  /**
   * Bölüm kimliği — HTML id niteliği. Sayfa içi çapa bağlantıları
   * (#hizmetler) buna bağlanır. Boşsa nitelik hiç basılmaz.
   */
  anchorId?: string;
  /** Listenin adı: "Kahveler", "Saç kesimi". Birden çok bölüm için bloğu tekrarlayın. */
  title?: string;
  subtitle?: string;
  /** price serbest metin: "₺120", "₺90–140". Para birimi biçimlenmez. */
  items: { name: string; price?: string; description?: string }[];
  /** Masaüstü sütun sayısı. */
  columns?: 1 | 2;
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
};

// Tailwind sınıfları düz metin olmalı — şablonla üretilemez.
const COLS: Record<number, string> = {
  1: "max-w-[720px]",
  2: "md:grid-cols-2",
};

/**
 * Menü ve fiyat listesi — kafe menüsü, berber tarifesi, atölye kalemleri.
 *
 * Ad ile fiyat arasında noktalı bir çizgi göz hizasını tutuyor; çizgi
 * yalnızca süs (aria-hidden). Kart yok: liste düz zeminde, uzun menüler
 * kutulara bölünüp dağılmasın. Bölümleri ayırmak için blok tekrar edilir;
 * tek blokta iç içe liste, editörde dizinin içinde dizi demekti.
 */
export function PriceList({
  anchorId,
  title,
  subtitle,
  items,
  columns = 2,
  padding,
  animation,
}: PriceListProps) {
  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className={`${container} flex flex-col gap-[var(--space-lg)]`}>
        {title || subtitle ? (
          <div className="flex flex-col gap-[var(--space)]">
            {title ? (
              <h2 className={`${heading} text-[length:var(--fs-h2)] text-balance`}>{title}</h2>
            ) : null}
            {subtitle ? (
              <p className="whitespace-pre-line max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
                {subtitle}
              </p>
            ) : null}
          </div>
        ) : null}

        <ul className={`grid gap-x-[calc(var(--space-lg)*1.5)] gap-y-[var(--space-lg)] ${COLS[columns] ?? COLS[2]}`}>
          {items.map((item, i) => (
            <li key={item.name + i} className="flex flex-col gap-1" {...staggerProps(animation, i)}>
              <div className="flex items-baseline gap-[var(--space)] text-[length:var(--fs-body)] leading-[1.4]">
                <span className="font-medium text-[color:var(--c-fg)]">{item.name}</span>
                {item.price ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="min-w-[var(--space)] flex-1 translate-y-[-0.25em] border-b border-dotted border-[var(--c-border)]"
                    />
                    <span className="shrink-0 font-medium tabular-nums text-[color:var(--c-fg)]">{item.price}</span>
                  </>
                ) : null}
              </div>
              {item.description ? (
                <p className="whitespace-pre-line max-w-[60ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
                  {item.description}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}

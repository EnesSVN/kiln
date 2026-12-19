import { staggerProps } from "@/lib/anim";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { container, heading } from "@/lib/styles";
import type { Animation, Responsive } from "@/lib/types";

export type StatsProps = {
  /**
   * Bölüm kimliği — HTML id niteliği. Sayfa içi çapa bağlantıları
   * (#hizmetler) buna bağlanır. Boşsa nitelik hiç basılmaz.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /** value serbest metin: "1.200+", "%98", "15 yıl". Sayaç animasyonu yok. */
  items: { value: string; label: string; text?: string }[];
  /** Masaüstü sütun sayısı. */
  columns?: 2 | 3 | 4;
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
};

// Tailwind sınıfları düz metin olmalı — şablonla üretilemez.
const COLS: Record<number, string> = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
  4: "grid-cols-2 lg:grid-cols-4",
};

/**
 * Rakam: başlık fontu ama vurgu renginde. styles.heading kullanılmıyor,
 * çünkü o metin rengini --c-fg'ye sabitliyor; iki renk sınıfı çakışırdı.
 * Dört sütunda bir basamak küçük: dar ekranda iki sütuna inince "1.200+"
 * gibi uzun değerler taşmasın.
 */
const figureClass =
  "font-[family-name:var(--font-heading)] font-semibold leading-[1.15] tracking-tight break-words text-[color:var(--c-primary)]";

/**
 * İstatistikler — büyük rakam, altında ne olduğu.
 *
 * Tanım listesi (dl): ekran okuyucu "Tamamlanan proje: 1.200+" diye
 * okuyor. Görsel sırada rakam üstte; DOM'da etiket (dt) önce geliyor,
 * sıra CSS ile çevriliyor (flex-col-reverse).
 *
 * Sayan rakam animasyonu bilerek YOK: istemci bileşeni ister ve JS
 * kapalıyken "0" gösterir. Giriş animasyonu diğer bloklardaki gibi CSS.
 */
export function Stats({
  anchorId,
  title,
  subtitle,
  items,
  columns = 4,
  padding,
  animation,
}: StatsProps) {
  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-surface)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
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

        <dl className={`grid gap-[var(--space-lg)] ${COLS[columns] ?? COLS[4]}`}>
          {items.map((item, i) => (
            <div key={item.label + i} className="flex flex-col-reverse justify-end gap-1" {...staggerProps(animation, i)}>
              <dt className="flex flex-col gap-1">
                <span className="text-[length:var(--fs-body)] font-medium text-[color:var(--c-fg)]">
                  {item.label}
                </span>
                {item.text ? (
                  <span className="whitespace-pre-line leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
                    {item.text}
                  </span>
                ) : null}
              </dt>
              <dd className={`${figureClass} ${columns === 4 ? "text-[length:var(--fs-h2)]" : "text-[length:var(--fs-h1)]"}`}>
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      </Reveal>
    </section>
  );
}

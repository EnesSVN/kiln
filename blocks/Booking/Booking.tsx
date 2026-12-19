import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { btnPrimary, container, heading, surface } from "@/lib/styles";
import type { Animation, Link, Responsive } from "@/lib/types";

export type BookingProps = {
  /**
   * Bölüm kimliği — HTML id niteliği. Sayfa içi çapa bağlantıları
   * (#hizmetler) buna bağlanır. Boşsa nitelik hiç basılmaz.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /** Randevunun kısa bilgileri: "Süre: 45 dakika", "Ücret: Ücretsiz". */
  details?: { label: string; value: string }[];
  /**
   * Randevu sayfasına giden düğme: Calendly, Google Takvim randevu sayfası
   * ya da bir rezervasyon servisi. Adresi boşsa düğme çıkmaz.
   */
  button?: Link;
  /** Düğmenin altındaki küçük not: "Onay e-postayla gelir." */
  note?: string;
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
};

/**
 * Randevu — kısa bilgilerle randevu ya da rezervasyon sayfasına giden düğme.
 *
 * Takvim sayfaya gömülmüyor: gömülü takvim servisin betiğini ve çerezlerini
 * siteye taşır, JavaScript kapalıyken de boş kalır. Düğme servisin kendi
 * sayfasını açıyor; servis değişince yalnızca adres değişiyor.
 */
export function Booking({ anchorId, title, subtitle, details, button, note, padding, animation }: BookingProps) {
  const visibleDetails = (details ?? []).filter((d) => d?.label?.trim() || d?.value?.trim());
  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal
        anim={animation}
        className={`${container} ${surface} grid gap-[var(--space-lg)] p-[var(--space-lg)] md:grid-cols-[1.2fr_1fr] md:items-center`}
      >
        <div className="flex flex-col gap-[var(--space)]">
          {title ? <h2 className={`${heading} text-[length:var(--fs-h2)] text-balance`}>{title}</h2> : null}
          {subtitle ? (
            <p className="whitespace-pre-line max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
              {subtitle}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-[var(--space)]">
          {visibleDetails.length ? (
            <dl className="flex flex-col gap-[calc(var(--space)/2)] text-[length:var(--fs-body)] leading-[1.6]">
              {visibleDetails.map((d, i) => (
                <div key={d.label + i} className="flex flex-wrap justify-between gap-x-[var(--space)] border-b border-[var(--c-border)] pb-[calc(var(--space)/2)]">
                  <dt className="text-[color:var(--c-muted)]">{d.label}</dt>
                  <dd className="font-medium text-[color:var(--c-fg)]">{d.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {button?.label && button.href ? (
            <a href={button.href} className={`${btnPrimary} w-full`}>
              {button.label}
            </a>
          ) : null}
          {note ? (
            <p className="whitespace-pre-line text-[length:var(--fs-body)] leading-[1.6] text-[color:var(--c-muted)]">{note}</p>
          ) : null}
        </div>
      </Reveal>
    </section>
  );
}

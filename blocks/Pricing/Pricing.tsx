import { staggerProps } from "@/lib/anim";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { btnPrimary, btnSecondary, container, heading, surface } from "@/lib/styles";
import type { Animation, Link, Responsive } from "@/lib/types";

export type PricingProps = {
  /**
   * Bölüm kimliği — HTML id niteliği. Sayfa içi çapa bağlantıları
   * (#hizmetler) buna bağlanır. Boşsa nitelik hiç basılmaz.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  plans: {
    name: string;
    /** Serbest metin: "₺1.200", "$49", "Teklif alın". Para birimi biçimlenmez. */
    price: string;
    /** "/ay", "proje başına" gibi; boşsa basılmaz. */
    period?: string;
    description?: string;
    /** Her satır bir madde. Boş satırlar atlanır. */
    features?: string;
    /** Etiketi boşsa buton çıkmaz. */
    cta?: Link;
    /** Doluysa plan öne çıkar: rozet basılır, butonu birincil olur. */
    badge?: string;
  }[];
  /** Masaüstü sütun sayısı. */
  columns?: 2 | 3 | 4;
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
};

// Tailwind sınıfları düz metin olmalı — şablonla üretilemez.
const COLS: Record<number, string> = {
  2: "md:grid-cols-2",
  3: "md:grid-cols-2 lg:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
};

/**
 * Fiyatlar — plan kartları.
 *
 * Öne çıkan plan kenarlık ya da gölgeyle değil rozet ve birincil butonla
 * ayrışıyor (docs/DESIGN.md · Kararlar: kartlarda kenarlık yok). Öteki
 * planların butonu ikincil; sayfada tek bir "asıl" eylem kalıyor.
 */
export function Pricing({
  anchorId,
  title,
  subtitle,
  plans,
  columns = 3,
  padding,
  animation,
}: PricingProps) {
  // Bölüm başlığı boşsa kartların başlığı h2: h1'den h3'e atlamasın.
  const KartBasligi = title ? "h3" : "h2";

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

        <ul className={`grid items-stretch gap-[var(--space-lg)] ${COLS[columns] ?? COLS[3]}`}>
          {plans.map((plan, i) => {
            const maddeler = (plan.features ?? "")
              .split("\n")
              .map((m) => m.trim())
              .filter(Boolean);
            const oneCikan = Boolean(plan.badge?.trim());
            return (
              <li
                key={plan.name + i}
                className={`${surface} flex flex-col gap-[var(--space-lg)] p-[var(--space-lg)]`}
                {...staggerProps(animation, i)}
              >
                <div className="flex flex-col gap-[var(--space)]">
                  <div className="flex flex-wrap items-center justify-between gap-[var(--space)]">
                    {plan.name ? (
                      <KartBasligi className={`${heading} text-[length:var(--fs-h3)]`}>{plan.name}</KartBasligi>
                    ) : null}
                    {oneCikan ? (
                      <span className="rounded-[var(--radius)] bg-[var(--c-primary)] px-3 py-1 text-[length:var(--fs-body)] font-medium leading-[1.4] text-[color:var(--c-primary-fg)]">
                        {plan.badge}
                      </span>
                    ) : null}
                  </div>
                  {plan.price ? (
                    <p className="flex flex-wrap items-baseline gap-2">
                      <span className={`${heading} text-[length:var(--fs-h2)]`}>{plan.price}</span>
                      {plan.period ? (
                        <span className="text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
                          {plan.period}
                        </span>
                      ) : null}
                    </p>
                  ) : null}
                  {plan.description ? (
                    <p className="whitespace-pre-line leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
                      {plan.description}
                    </p>
                  ) : null}
                </div>

                {maddeler.length ? (
                  <ul className="flex flex-col gap-[var(--space)]">
                    {maddeler.map((m, j) => (
                      <li
                        key={m + j}
                        className="flex items-start gap-2 leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-fg)]"
                      >
                        <svg
                          aria-hidden="true"
                          className="mt-[0.3em] h-4 w-4 shrink-0 text-[color:var(--c-primary)]"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                        {m}
                      </li>
                    ))}
                  </ul>
                ) : null}

                {/* Buton kartın dibine yapışıyor: maddesi az olan planın
                    butonu yanındakilerle aynı hizada dursun. */}
                {plan.cta?.label && plan.cta.href ? (
                  <a href={plan.cta.href} className={`${oneCikan ? btnPrimary : btnSecondary} mt-auto`}>
                    {plan.cta.label}
                  </a>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Reveal>
    </section>
  );
}

import { bt } from "@/lib/block-text";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { container, heading } from "@/lib/styles";
import type { Animation, Responsive } from "@/lib/types";

export type ComparisonProps = {
  /**
   * Bölüm kimliği — HTML id niteliği. Sayfa içi çapa bağlantıları
   * (#hizmetler) buna bağlanır. Boşsa nitelik hiç basılmaz.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /** Sütunlar. featured: o sütun zeminle vurgulanır. */
  plans: { name: string; featured?: boolean }[];
  /**
   * Satırlar. values her satırda bir hücre, sütun sırasıyla.
   * "✓", "+", "evet", "var", "yes" → onay işareti; "-", "hayır", "yok",
   * "no" ya da boş → çizgi. Başka her şey olduğu gibi yazılır ("10 GB").
   */
  rows: { label: string; values: string }[];
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** Sitenin dili; Render veriyor. Sabit metinler için. */
  lang?: string;
};

const EVET = new Set(["✓", "✔", "+", "yes", "evet", "var", "true"]);
const HAYIR = new Set(["", "-", "–", "—", "no", "hayır", "yok", "false"]);

function Hucre({ deger, lang }: { deger: string; lang?: string }) {
  const kucuk = deger.trim().toLocaleLowerCase("tr");
  if (EVET.has(kucuk)) {
    return (
      <>
        <svg
          aria-hidden="true"
          className="mx-auto size-5 text-[color:var(--c-primary)]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
        <span className="sr-only">{bt(lang, "included")}</span>
      </>
    );
  }
  if (HAYIR.has(kucuk)) {
    return (
      <>
        <span aria-hidden="true" className="text-[color:var(--c-muted)]">
          –
        </span>
        <span className="sr-only">{bt(lang, "notIncluded")}</span>
      </>
    );
  }
  return <>{deger.trim()}</>;
}

/**
 * Karşılaştırma tablosu — paketleri satır satır kıyaslar.
 *
 * Gerçek bir <table>: başlık hücreleri scope'lu, ekran okuyucu her hücrede
 * hangi paket ve hangi özellik olduğunu söylüyor. Onay işareti ve çizgi
 * yalnızca görsel; okunacak metin sr-only.
 *
 * Dar ekranda tablo sığmıyorsa kendi kutusu içinde yatay kayıyor; sayfa
 * kaymıyor. Satır çizgileri bilerek var: kartlardaki "kenarlık yok"
 * kuralı tabloya uymuyor; çizgi olmadan göz satırı sütunlar boyunca izleyemiyor.
 */
export function Comparison({
  anchorId,
  title,
  subtitle,
  plans,
  rows,
  padding,
  animation,
  lang,
}: ComparisonProps) {
  const vurgu = "bg-[var(--c-surface)]";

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

        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-[length:var(--fs-body)] leading-[1.4]">
            <thead>
              <tr>
                {/* Köşe hücresi de başlık: ekran okuyucu sütunu boş hücre diye okumasın. */}
                <th scope="col" className="w-[34%]">
                  <span className="sr-only">{bt(lang, "feature")}</span>
                </th>
                {plans.map((plan, i) => (
                  <th
                    key={plan.name + i}
                    scope="col"
                    className={`${heading} rounded-t-[var(--radius)] p-[var(--space)] text-center text-[length:var(--fs-h3)] ${plan.featured ? vurgu : ""}`}
                  >
                    {plan.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, r) => {
                const hucreler = (row.values ?? "").split("\n");
                return (
                  <tr key={row.label + r} className="border-t border-[var(--c-border)]">
                    <th
                      scope="row"
                      className="p-[var(--space)] text-left font-normal text-[color:var(--c-fg)]"
                    >
                      {row.label}
                    </th>
                    {plans.map((plan, i) => (
                      <td
                        key={i}
                        className={`p-[var(--space)] text-center text-[color:var(--c-fg)] ${plan.featured ? vurgu : ""}`}
                      >
                        <Hucre deger={hucreler[i] ?? ""} lang={lang} />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Reveal>
    </section>
  );
}

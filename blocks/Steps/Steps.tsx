import { staggerProps } from "@/lib/anim";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { container, heading } from "@/lib/styles";
import type { Animation, Responsive } from "@/lib/types";

export type StepsProps = {
  /**
   * Bölüm kimliği — HTML id niteliği. Sayfa içi çapa bağlantıları
   * (#hizmetler) buna bağlanır. Boşsa nitelik hiç basılmaz.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  items: { title: string; text?: string }[];
  /**
   * grid: adımlar yan yana (masaüstünde en fazla dört sütun).
   * timeline: alt alta, solda numaraları birleştiren bir çizgiyle.
   */
  layout?: "grid" | "timeline";
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
};

// Tailwind sınıfları düz metin olmalı — şablonla üretilemez.
const COLS: Record<number, string> = {
  1: "",
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
};

const numberClass =
  "grid size-11 shrink-0 place-items-center rounded-full bg-[var(--c-primary)] font-[family-name:var(--font-heading)] text-[length:var(--fs-body)] font-semibold text-[color:var(--c-primary-fg)]";

/**
 * Adımlar — numaralı süreç ("nasıl çalışıyoruz") ya da zaman çizelgesi.
 *
 * Liste sıralı (ol): ekran okuyucu sırayı listeden alıyor, o yüzden
 * görünen numara aria-hidden. Numara yuvarlağı 44px; dokunma hedefi değil
 * ama diğer bloklardaki 44px ölçüsüyle hizalı duruyor.
 */
export function Steps({
  anchorId,
  title,
  subtitle,
  items,
  layout = "grid",
  padding,
  animation,
}: StepsProps) {
  const isTimeline = layout === "timeline";
  const columns = COLS[Math.min(Math.max(items.length, 1), 4)];

  // Bölüm başlığı boşsa kartların başlığı h2: h1'den h3'e atlamasın.
  const CardHeading = title ? "h3" : "h2";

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

        <ol
          className={
            isTimeline
              ? "flex max-w-[720px] flex-col"
              : `grid gap-[var(--space-lg)] ${columns}`
          }
        >
          {items.map((item, i) => {
            const last = i === items.length - 1;
            return (
              <li
                key={item.title + i}
                className={
                  isTimeline
                    ? "relative flex gap-[var(--space)] pb-[var(--space-lg)] last:pb-0"
                    : "flex flex-col gap-[var(--space)]"
                }
                {...staggerProps(animation, i)}
              >
                {/* Çizgi numaranın ortasından bir sonrakine iniyor; son adımda yok. */}
                {isTimeline && !last ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-11 bottom-0 left-[21px] w-[2px] bg-[var(--c-border)]"
                  />
                ) : null}
                <span aria-hidden="true" className={numberClass}>
                  {i + 1}
                </span>
                <div className={`flex flex-col gap-2 ${isTimeline ? "pt-2" : ""}`}>
                  {item.title ? (
                    <CardHeading className={`${heading} text-[length:var(--fs-h3)]`}>{item.title}</CardHeading>
                  ) : null}
                  {item.text ? (
                    <p className="whitespace-pre-line max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
                      {item.text}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      </Reveal>
    </section>
  );
}

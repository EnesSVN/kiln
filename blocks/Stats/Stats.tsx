import { staggerProps } from "@/lib/anim";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { container, heading } from "@/lib/styles";
import type { Animation, Responsive } from "@/lib/types";

export type StatsProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /** value is free text: "1,200+", "98%", "15 years". There is no counting animation. */
  items: { value: string; label: string; text?: string }[];
  /** Number of columns on desktop. */
  columns?: 2 | 3 | 4;
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
};

// Tailwind classes must be plain strings — they cannot be built from a template.
const COLS: Record<number, string> = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
  4: "grid-cols-2 lg:grid-cols-4",
};

/**
 * Figure: heading font but in the accent colour. styles.heading is not used
 * because it fixes the text colour to --c-fg; two colour classes would clash.
 * One step smaller with four columns, so long values like "1,200+" don't
 * overflow when the grid drops to two columns on narrow screens.
 */
const figureClass =
  "font-[family-name:var(--font-heading)] font-semibold leading-[1.15] tracking-tight break-words text-[color:var(--c-primary)]";

/**
 * Stats — a large figure with what it means underneath.
 *
 * A description list (dl): screen readers read "Projects delivered: 1,200+".
 * Visually the figure is on top; in the DOM the label (dt) comes first and
 * CSS flips the order (flex-col-reverse).
 *
 * No counting animation on purpose: it would need a client component and
 * would show "0" with JavaScript off. The entry animation is CSS like the
 * other blocks.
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

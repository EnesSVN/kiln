import { staggerProps } from "@/lib/anim";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { container, heading } from "@/lib/styles";
import type { Animation, Responsive } from "@/lib/types";

export type PriceListProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  /** The list's name: "Coffee", "Haircuts". Repeat the block for more sections. */
  title?: string;
  subtitle?: string;
  /** price is free text: "$12", "$9–14". Currency is not formatted. */
  items: { name: string; price?: string; description?: string }[];
  /** Number of columns on desktop. */
  columns?: 1 | 2;
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
};

// Tailwind classes must be plain strings — they cannot be built from a template.
const COLS: Record<number, string> = {
  1: "max-w-[720px]",
  2: "md:grid-cols-2",
};

/**
 * Menu and price list — a café menu, a barber's price list, workshop items.
 *
 * A dotted line between name and price guides the eye; it is decoration
 * only (aria-hidden). No cards: the list sits on the plain background so
 * long menus are not broken up into boxes. Repeat the block for sections;
 * nested lists in one block would mean an array inside an array in the editor.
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

import { staggerProps } from "@/lib/anim";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { container, heading } from "@/lib/styles";
import type { Animation, Responsive } from "@/lib/types";

export type StepsProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  items: { title: string; text?: string }[];
  /**
   * grid: steps side by side (at most four columns on desktop).
   * timeline: one under another, with a line joining the numbers on the left.
   */
  layout?: "grid" | "timeline";
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
};

// Tailwind classes must be plain strings — they cannot be built from a template.
const COLS: Record<number, string> = {
  1: "",
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
};

const numberClass =
  "grid size-11 shrink-0 place-items-center rounded-full bg-[var(--c-primary)] font-[family-name:var(--font-heading)] text-[length:var(--fs-body)] font-semibold text-[color:var(--c-primary-fg)]";

/**
 * Steps — a numbered process ("how we work") or a timeline.
 *
 * The list is ordered (ol): screen readers get the order from the list, so
 * the visible number is aria-hidden. The number circle is 44px; it is not a
 * touch target, but it lines up with the 44px size used in other blocks.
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

  // With no section title the card titles are h2, so the outline does not jump from h1 to h3.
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
                {/* The line runs from the middle of this number down to the next; the last step has none. */}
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

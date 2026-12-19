import { staggerProps } from "@/lib/anim";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { btnPrimary, btnSecondary, container, heading, surface } from "@/lib/styles";
import type { Animation, Link, Responsive } from "@/lib/types";

export type PricingProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  plans: {
    name: string;
    /** Free text: "₺1,200", "$49", "Ask for a quote". Currency is not formatted. */
    price: string;
    /** Like "/month" or "per project"; not rendered if empty. */
    period?: string;
    description?: string;
    /** One item per line. Empty lines are skipped. */
    features?: string;
    /** If the label is empty, no button is rendered. */
    cta?: Link;
    /** If set, the plan is highlighted: the badge shows and its button becomes primary. */
    badge?: string;
  }[];
  /** Number of columns on desktop. */
  columns?: 2 | 3 | 4;
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
};

// Tailwind classes must be plain strings — they cannot be built from a template.
const COLS: Record<number, string> = {
  2: "md:grid-cols-2",
  3: "md:grid-cols-2 lg:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
};

/**
 * Pricing — plan cards.
 *
 * The highlighted plan stands out with a badge and a primary button, not a
 * border or shadow (cards have no borders). The other plans get secondary
 * buttons, so the page keeps a single "main" action.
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

        <ul className={`grid items-stretch gap-[var(--space-lg)] ${COLS[columns] ?? COLS[3]}`}>
          {plans.map((plan, i) => {
            const bullets = (plan.features ?? "")
              .split("\n")
              .map((m) => m.trim())
              .filter(Boolean);
            const featured = Boolean(plan.badge?.trim());
            return (
              <li
                key={plan.name + i}
                className={`${surface} flex flex-col gap-[var(--space-lg)] p-[var(--space-lg)]`}
                {...staggerProps(animation, i)}
              >
                <div className="flex flex-col gap-[var(--space)]">
                  <div className="flex flex-wrap items-center justify-between gap-[var(--space)]">
                    {plan.name ? (
                      <CardHeading className={`${heading} text-[length:var(--fs-h3)]`}>{plan.name}</CardHeading>
                    ) : null}
                    {featured ? (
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

                {bullets.length ? (
                  <ul className="flex flex-col gap-[var(--space)]">
                    {bullets.map((m, j) => (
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

                {/* The button sticks to the bottom of the card, so a plan with fewer
                    items keeps its button level with its neighbours. */}
                {plan.cta?.label && plan.cta.href ? (
                  <a href={plan.cta.href} className={`${featured ? btnPrimary : btnSecondary} mt-auto`}>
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

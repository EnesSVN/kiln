import { bt } from "@/lib/block-text";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { container, heading } from "@/lib/styles";
import type { Animation, Responsive } from "@/lib/types";

export type ComparisonProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /** Columns. featured: that column is highlighted with a background. */
  plans: { name: string; featured?: boolean }[];
  /**
   * Rows. values holds one cell per line, in column order.
   * "✓", "+", "evet", "var", "yes" → a check mark; "-", "hayır", "yok",
   * "no" or empty → a dash. Anything else is printed as is ("10 GB").
   */
  rows: { label: string; values: string }[];
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** The site's language, passed in by Render. Used for built-in text. */
  lang?: string;
};

const YES = new Set(["✓", "✔", "+", "yes", "evet", "var", "true"]);
const NO = new Set(["", "-", "–", "—", "no", "hayır", "yok", "false"]);

function Cell({ value, lang }: { value: string; lang?: string }) {
  const lower = value.trim().toLocaleLowerCase("tr");
  if (YES.has(lower)) {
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
  if (NO.has(lower)) {
    return (
      <>
        <span aria-hidden="true" className="text-[color:var(--c-muted)]">
          –
        </span>
        <span className="sr-only">{bt(lang, "notIncluded")}</span>
      </>
    );
  }
  return <>{value.trim()}</>;
}

/**
 * Comparison table — compares plans row by row.
 *
 * A real <table>: header cells have scope, so screen readers say which plan
 * and which feature each cell belongs to. The check mark and dash are only
 * visual; the text to read is sr-only.
 *
 * If the table does not fit a narrow screen it scrolls sideways inside its
 * own box; the page does not. The row lines are intentional: the "no
 * borders" rule for cards does not suit a table; without lines the eye
 * cannot follow a row across the columns.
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
  const accent = "bg-[var(--c-surface)]";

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
                {/* The corner cell is a header too, so screen readers do not read the column as an empty cell. */}
                <th scope="col" className="w-[34%]">
                  <span className="sr-only">{bt(lang, "feature")}</span>
                </th>
                {plans.map((plan, i) => (
                  <th
                    key={plan.name + i}
                    scope="col"
                    className={`${heading} rounded-t-[var(--radius)] p-[var(--space)] text-center text-[length:var(--fs-h3)] ${plan.featured ? accent : ""}`}
                  >
                    {plan.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, r) => {
                const cells = (row.values ?? "").split("\n");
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
                        className={`p-[var(--space)] text-center text-[color:var(--c-fg)] ${plan.featured ? accent : ""}`}
                      >
                        <Cell value={cells[i] ?? ""} lang={lang} />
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

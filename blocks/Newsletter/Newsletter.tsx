import { bt } from "@/lib/block-text";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { btnPrimary, container, heading } from "@/lib/styles";
import type { Animation, Responsive } from "@/lib/types";

export type NewsletterProps = {
  /**
   * Section identity — the HTML id attribute. In-page anchor links
   * (#services) point here. When empty the attribute is not printed at all.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /**
   * The newsletter service's form address (Mailchimp, Buttondown, Brevo…). When
   * empty, the form is NOT PRINTED AT ALL: the submitted address would go nowhere.
   */
  formAction?: string;
  /** The name the service gives its email field: "email" for most, "EMAIL" on Mailchimp. */
  fieldName?: string;
  /** Label of the email box. When empty, "Email" in the site's language. */
  emailLabel?: string;
  buttonLabel?: string;
  /** Small note under the form: "You can unsubscribe any time." */
  note?: string;
  /** The site's language; Render passes it. For fixed strings. */
  lang?: string;
  /** When not given, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
};

const input =
  "min-h-[44px] w-full flex-1 rounded-[var(--radius)] border border-[color:var(--c-field)] bg-[var(--c-surface)] px-[calc(var(--space)/2)] text-[length:var(--fs-body)] text-[color:var(--c-fg)] outline-none focus-visible:border-[color:var(--c-primary)] focus-visible:ring-2 focus-visible:ring-[var(--c-primary)]";

/** Field name sent to the service: letters, digits, _ - [ ]. Anything else falls back to "email". */
export function newsletterFieldName(name: unknown): string {
  const clean = typeof name === "string" ? name.trim() : "";
  return /^[A-Za-z0-9_\-[\]]{1,64}$/.test(clean) ? clean : "email";
}

/**
 * Newsletter signup — a single email box and a button. No JavaScript: the form
 * sends a plain POST to the newsletter service's address, and the service shows
 * the thank-you page. With no back end, the service stores the address.
 */
export function Newsletter({
  anchorId,
  title,
  subtitle,
  formAction,
  fieldName,
  emailLabel,
  buttonLabel,
  note,
  lang,
  padding,
  animation,
}: NewsletterProps) {
  const target = typeof formAction === "string" ? formAction.trim() : "";
  const label = (typeof emailLabel === "string" ? emailLabel.trim() : "") || bt(lang, "formEmail");
  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-surface)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className={`${container} flex flex-col items-center gap-[var(--space)] text-center`}>
        {title ? <h2 className={`${heading} text-[length:var(--fs-h2)] text-balance`}>{title}</h2> : null}
        {subtitle ? (
          <p className="whitespace-pre-line max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
            {subtitle}
          </p>
        ) : null}
        {target ? (
          <form
            action={target}
            method="post"
            className="mt-[calc(var(--space)/2)] flex w-full max-w-[480px] flex-col gap-[calc(var(--space)/2)] sm:flex-row"
          >
            <label className="flex flex-1">
              <span className="sr-only">{label}</span>
              <input
                className={input}
                type="email"
                name={newsletterFieldName(fieldName)}
                autoComplete="email"
                placeholder={label}
                required
              />
            </label>
            <button type="submit" className={`${btnPrimary} shrink-0`}>
              {typeof buttonLabel === "string" || buttonLabel == null
                ? buttonLabel?.trim() || bt(lang, "newsletterSubscribe")
                : buttonLabel}
            </button>
          </form>
        ) : null}
        {note ? (
          <p className="whitespace-pre-line text-[length:var(--fs-body)] leading-[1.6] text-[color:var(--c-muted)]">{note}</p>
        ) : null}
      </Reveal>
    </section>
  );
}

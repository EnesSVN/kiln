import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { btnPrimary, container, heading, surface } from "@/lib/styles";
import type { Animation, Link, Responsive } from "@/lib/types";

export type BookingProps = {
  /**
   * Section identity — the HTML id attribute. In-page anchor links
   * (#services) point here. When empty the attribute is not printed at all.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /** Short details of the appointment: "Duration: 45 minutes", "Price: Free". */
  details?: { label: string; value: string }[];
  /**
   * Button to the booking page: Calendly, a Google Calendar booking page
   * or a reservation service. When its address is empty, no button appears.
   */
  button?: Link;
  /** Small note under the button: "Confirmation arrives by email." */
  note?: string;
  /** When not given, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
};

/**
 * Booking — a button with short details that leads to an appointment or reservation page.
 *
 * The calendar is not embedded in the page: an embedded calendar brings the
 * service's script and cookies onto the site, and stays empty with JavaScript
 * off. The button opens the service's own page; when the service changes,
 * only the address changes.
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

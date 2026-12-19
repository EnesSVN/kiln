import { bt } from "@/lib/block-text";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { btnSecondary, container, frame, heading, navLink, surface } from "@/lib/styles";
import type { Animation, Link, Responsive } from "@/lib/types";

export type LocationProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /** Line breaks are kept. */
  address?: string;
  phone?: string;
  email?: string;
  /** Each row is a day or a range of days: "Monday–Friday", "09:00–18:00". */
  hours: { day: string; time: string }[];
  /** The map service's "directions" link. If the label is empty, no button is rendered. */
  directions?: Link;
  /** The map service's embed URL. If empty, no map is rendered. */
  mapEmbedUrl?: string;
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** The site's language, passed in by Render. Used for built-in text. */
  lang?: string;
};

/**
 * The map address to embed. When a map service's whole "embed" code
 * (<iframe src="…">) is pasted, the address inside it is used; before, it
 * turned into a relative address and showed an empty frame. Only https
 * addresses are embedded; anything else shows no map.
 */
export function mapUrl(input: string | undefined): string | null {
  let path = (input ?? "").trim();
  const code = /<iframe[^>]*\ssrc\s*=\s*(["'])(.*?)\1/i.exec(path);
  if (code) path = code[2].replace(/&amp;/g, "&");
  try {
    const url = new URL(path);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Hours and location — address, opening hours and a map.
 *
 * Unlike Contact there is no form: for businesses with a shop it answers
 * "where and when are you open" at a glance. The hours are a description
 * list (dl): screen readers read "Saturday: 10:00–16:00".
 * Without a map the info card does not stretch to full width; it stays readable.
 */
export function Location({
  anchorId,
  title,
  subtitle,
  address,
  phone,
  email,
  hours,
  directions,
  mapEmbedUrl,
  padding,
  animation,
  lang,
}: LocationProps) {
  const filledHours = hours.filter((h) => h.day || h.time);
  const map = mapUrl(mapEmbedUrl);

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

        <div
          className={`grid items-start gap-[var(--space-lg)] ${mapEmbedUrl ? "md:grid-cols-[1fr_1.4fr]" : "max-w-[560px]"}`}
        >
          <div className={`${surface} flex flex-col gap-[var(--space-lg)] p-[var(--space-lg)]`}>
            {address || phone || email ? (
              <div className="flex flex-col gap-2 text-[length:var(--fs-body)] leading-[1.6] text-[color:var(--c-muted)]">
                {address ? <p className="whitespace-pre-line text-[color:var(--c-fg)]">{address}</p> : null}
                {phone ? (
                  <a href={`tel:${phone.replace(/\s/g, "")}`} className={navLink}>
                    {phone}
                  </a>
                ) : null}
                {email ? (
                  <a href={`mailto:${email}`} className={navLink}>
                    {email}
                  </a>
                ) : null}
              </div>
            ) : null}

            {filledHours.length ? (
              <dl className="flex flex-col gap-2 text-[length:var(--fs-body)] leading-[1.6]">
                {filledHours.map((h, i) => (
                  <div
                    key={h.day + i}
                    className="flex flex-wrap justify-between gap-x-[var(--space)]"
                  >
                    <dt className="text-[color:var(--c-fg)]">{h.day}</dt>
                    <dd className="text-[color:var(--c-muted)] tabular-nums">{h.time}</dd>
                  </div>
                ))}
              </dl>
            ) : null}

            {directions?.label && directions.href ? (
              <a href={directions.href} className={`${btnSecondary} self-start`}>
                {directions.label}
              </a>
            ) : null}
          </div>

          {map ? (
            <div className={frame}>
              {/* The map frame cannot navigate the page or submit forms. */}
              <iframe
                src={map}
                title={bt(lang, "locationMap")}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                className="aspect-[4/3] w-full border-0"
              />
            </div>
          ) : null}
        </div>
      </Reveal>
    </section>
  );
}

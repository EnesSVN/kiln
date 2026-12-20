import { visibleLinks } from "@/lib/link";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { container, heading, navLink } from "@/lib/styles";
import type { Animation, Link, Responsive } from "@/lib/types";

/* A link with an empty address is NOT rendered. Clicking href="" reloads
   the page: visitors pressed a dead button and thought nothing happened.
   If there is a label but no address, the link is left out entirely. */

export type FooterProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  about: { title: string; text: string };
  links: { title: string; items: Link[] };
  /** More link columns after the first one (services, legal pages…). */
  moreColumns?: { title: string; items: Link[] }[];
  contact: {
    title: string;
    phone?: string;
    email?: string;
    address?: string;
    /** Free-form line — opening hours, a licence note and so on. */
    hours?: string;
  };
  /** Bottom strip — the copyright line. */
  bottomText?: string;
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
};

// Tailwind classes must be plain strings — they cannot be built from a template.
const GRID: Record<number, string> = {
  1: "md:grid-cols-1",
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
  4: "md:grid-cols-2 lg:grid-cols-4",
  5: "md:grid-cols-3 lg:grid-cols-5",
  6: "md:grid-cols-3 lg:grid-cols-6",
};

/** Footer — about / link columns / contact + a bottom strip. */
export function Footer({
  anchorId,
  about,
  links,
  moreColumns,
  contact,
  bottomText,
  padding,
  animation,
}: FooterProps) {
  const columnTitle = `${heading} text-[length:var(--fs-h3)]`;
  const hasContact = Boolean(contact.phone || contact.email || contact.address || contact.hours);
  const linkColumns = [links, ...(Array.isArray(moreColumns) ? moreColumns : [])]
    .map((column) => ({ title: column?.title ?? "", items: visibleLinks(column?.items ?? []) }))
    .filter((column) => column.title || column.items.length > 0);
  const columnCount =
    (about.title || about.text ? 1 : 0) + linkColumns.length + (contact.title || hasContact ? 1 : 0);

  return (
    <footer
      id={anchorId || undefined}
      className={`border-t border-[var(--c-border)] bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className={container}>
        {/* One column on mobile */}
        <div className={`grid gap-[var(--space-lg)] ${GRID[Math.min(6, Math.max(1, columnCount))]}`}>
          {/* A fully empty column is not rendered at all: a column with neither
              a heading nor content took up space in the grid and left an empty
              <div> in the output. */}
          {about.title || about.text ? (
            <div className="flex flex-col gap-[var(--space)]">
              {about.title ? <h2 className={columnTitle}>{about.title}</h2> : null}
              {about.text ? (
                <p className="whitespace-pre-line max-w-[65ch] text-[length:var(--fs-body)] leading-[1.6] text-[color:var(--c-muted)]">
                  {about.text}
                </p>
              ) : null}
            </div>
          ) : null}

          {linkColumns.map((column, i) => (
            <div key={column.title + i} className="flex flex-col gap-[var(--space)]">
              {column.title ? <h2 className={columnTitle}>{column.title}</h2> : null}
              {column.items.length > 0 ? (
                <ul className="grid grid-cols-2 gap-x-[var(--space)] md:grid-cols-1">
                  {column.items.map((link) => (
                    <li key={link.href + link.label}>
                      <a href={link.href} className={navLink}>
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}

          {contact.title || hasContact ? (
            <div className="flex flex-col gap-[var(--space)]">
              {contact.title ? <h2 className={columnTitle}>{contact.title}</h2> : null}
              {hasContact ? (
                <ul className="flex flex-col text-[length:var(--fs-body)] leading-[1.6] text-[color:var(--c-muted)]">
                  {contact.phone ? (
                    <li>
                      <a href={`tel:${contact.phone.replace(/\s/g, "")}`} className={navLink}>
                        {contact.phone}
                      </a>
                    </li>
                  ) : null}
                  {contact.email ? (
                    <li>
                      <a href={`mailto:${contact.email}`} className={navLink}>
                        {contact.email}
                      </a>
                    </li>
                  ) : null}
                  {contact.address ? <li className="whitespace-pre-line">{contact.address}</li> : null}
                  {contact.hours ? <li>{contact.hours}</li> : null}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>

        {bottomText ? (
          <div className="mt-[var(--space-lg)] border-t border-[var(--c-border)] pt-[var(--space)]">
            <p className="text-[length:var(--fs-body)] leading-[1.6] text-[color:var(--c-muted)]">
              {bottomText}
            </p>
          </div>
        ) : null}
      </Reveal>
    </footer>
  );
}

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

/** Footer — 3 columns (about / links / contact) + a bottom strip. */
export function Footer({
  anchorId,
  about,
  links,
  contact,
  bottomText,
  padding,
  animation,
}: FooterProps) {
  const columnTitle = `${heading} text-[length:var(--fs-h3)]`;
  const shownLinks = visibleLinks(links.items);
  const hasContact = Boolean(contact.phone || contact.email || contact.address || contact.hours);

  return (
    <footer
      id={anchorId || undefined}
      className={`border-t border-[var(--c-border)] bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className={container}>
        {/* One column on mobile */}
        <div className="grid gap-[var(--space-lg)] md:grid-cols-3">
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

          {links.title || shownLinks.length > 0 ? (
            <div className="flex flex-col gap-[var(--space)]">
              {links.title ? <h2 className={columnTitle}>{links.title}</h2> : null}
              {shownLinks.length > 0 ? (
                <ul className="grid grid-cols-2 gap-x-[var(--space)] md:grid-cols-1">
                  {shownLinks.map((link) => (
                    <li key={link.href + link.label}>
                      <a href={link.href} className={navLink}>
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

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

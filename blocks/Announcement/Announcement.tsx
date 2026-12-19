import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { container } from "@/lib/styles";
import type { Animation, Link, Responsive } from "@/lib/types";

export type AnnouncementProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  /** One sentence: "Free site visit all through January." */
  text: string;
  /** The link next to the text. Not rendered if the label is empty. */
  link?: Link;
  /** primary: a bar in the accent colour. surface: the card tone, calmer. */
  tone?: "primary" | "surface";
  /** If omitted, it comes from the theme's density setting (thin band spacing). */
  padding?: Responsive<number>;
  animation?: Animation;
};

/**
 * Announcement bar — a thin line for an offer or news at the very top of the page.
 *
 * No close button on purpose: keeping a dismissed bar closed would need a
 * client component and browser storage. When the announcement is over it
 * is removed in the editor. Spacing comes from --pad-band, as thin as the header.
 */
export function Announcement({
  anchorId,
  text,
  link,
  tone = "primary",
  padding,
  animation,
}: AnnouncementProps) {
  const primary = tone === "primary";
  return (
    <div
      id={anchorId || undefined}
      className={`${primary ? "bg-[var(--c-primary)] text-[color:var(--c-primary-fg)]" : "bg-[var(--c-surface)] text-[color:var(--c-fg)]"} ${padding === undefined ? "p-[var(--pad-band)]" : resp(padding, "p")}`}
    >
      <Reveal
        anim={animation}
        className={`${container} flex flex-wrap items-center justify-center gap-x-[var(--space)] text-center text-[length:var(--fs-body)] leading-[1.4]`}
      >
        {text ? <p className="py-2">{text}</p> : null}
        {link?.label && link.href ? (
          <a
            href={link.href}
            className="inline-flex min-h-[44px] items-center font-medium underline underline-offset-4 transition-opacity hover:opacity-80"
          >
            {link.label}
          </a>
        ) : null}
      </Reveal>
    </div>
  );
}

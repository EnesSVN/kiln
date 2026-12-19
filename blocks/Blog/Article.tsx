import type { ReactNode } from "react";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { type Inline, parseRichText } from "@/lib/rich-text";
import { heading } from "@/lib/styles";
import type { Animation, Responsive } from "@/lib/types";

export type ArticleProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. When empty, the attribute is not written at all.
   */
  anchorId?: string;
  /**
   * The post's text. A blank line starts a new paragraph; "## " is a
   * subheading, "### " a smaller heading, "- " a list item, "1. " a numbered
   * item, "> " a quote. Inside a line: **bold**, *italic* and
   * [a link](https://…). The rules live in lib/rich-text.ts.
   */
  body: string;
  /** When not set, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
};

const paragraphClass = "leading-[1.7] text-[length:var(--fs-body)] text-pretty text-[color:var(--c-fg)]";

/**
 * Post body — a single column for long reading.
 *
 * Lines wrap at 68 characters: wider lines tire the eye on the way back
 * to the start of the next line. Made for the body of a blog post, but
 * usable on any page (privacy notice, terms of use).
 *
 * The text is parsed from plain writing, never printed as HTML: a "<" in
 * the post shows up on the page as a character.
 */
export function Article({ anchorId, body, padding, animation }: ArticleProps) {
  const blocks = parseRichText(typeof body === "string" ? body : "");

  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className="mx-auto flex w-full max-w-[68ch] flex-col gap-[var(--space)]">
        {blocks.map((b, i) => {
          switch (b.type) {
            case "h2":
              return (
                <h2 key={i} className={`${heading} mt-[var(--space)] text-[length:var(--fs-h2)] text-balance`}>
                  {inline(b.children)}
                </h2>
              );
            case "h3":
              return (
                <h3 key={i} className={`${heading} mt-[var(--space)] text-[length:var(--fs-h3)] text-balance`}>
                  {inline(b.children)}
                </h3>
              );
            case "ul":
            case "ol": {
              const List = b.type;
              return (
                <List
                  key={i}
                  start={b.type === "ol" ? b.start : undefined}
                  className={`${paragraphClass} flex flex-col gap-2 ps-6 ${b.type === "ul" ? "list-disc" : "list-decimal"} marker:text-[color:var(--c-muted)]`}
                >
                  {b.items.map((m, j) => (
                    <li key={j}>{inline(m)}</li>
                  ))}
                </List>
              );
            }
            case "quote":
              return (
                <blockquote
                  key={i}
                  className={`${paragraphClass} border-s-2 border-[var(--c-primary)] ps-[var(--space)] text-[length:var(--fs-h3)] italic`}
                >
                  {inline(b.children)}
                </blockquote>
              );
            default:
              return (
                <p key={i} className={paragraphClass}>
                  {inline(b.children)}
                </p>
              );
          }
        })}
      </Reveal>
    </section>
  );
}

function inline(parts: Inline[]): ReactNode {
  return parts.map((p, i) => {
    switch (p.type) {
      case "strong":
        return <strong key={i} className="font-semibold">{inline(p.children)}</strong>;
      case "em":
        return <em key={i}>{inline(p.children)}</em>;
      case "link":
        return (
          <a
            key={i}
            href={p.href}
            className="text-[color:var(--c-primary)] underline underline-offset-2 hover:no-underline"
          >
            {inline(p.children)}
          </a>
        );
      default:
        return p.text;
    }
  });
}

import { bt } from "./block-text";
import { Media } from "./Media";
import { btnPrimary, container, heading } from "./styles";
import type { CollectionCard } from "./types";

/**
 * A collection entry's own page: its title, picture, text and the other
 * fields, between the site's shared blocks (menu, footer). Used by the
 * entry page route of a collection whose entries have pages.
 *
 * The text keeps its line breaks; an empty line starts a new paragraph.
 * A link field, when filled, becomes a button.
 */
export function EntryView({ card, lang }: { card: CollectionCard; lang?: string }) {
  const paragraphs = (card.text ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return (
    <main className="bg-[var(--c-bg)] p-[var(--pad-section)] text-[color:var(--c-fg)]">
      <article className={`${container} flex max-w-[820px] flex-col gap-[var(--space-lg)]`}>
        <h1 className={`${heading} text-[length:var(--fs-h1)] text-balance [overflow-wrap:anywhere]`}>{card.title}</h1>
        {card.image ? (
          <Media
            image={card.image}
            lang={lang}
            eager
            className="aspect-[16/9] w-full rounded-[var(--radius)] object-cover"
            width={1600}
            height={900}
            sizes="(min-width: 860px) 820px, 100vw"
          />
        ) : null}
        {paragraphs.map((p, i) => (
          <p key={i} className="whitespace-pre-line max-w-[65ch] leading-[1.7] text-[length:var(--fs-body)]">
            {p}
          </p>
        ))}
        {card.details.length ? (
          <dl className="grid gap-x-6 gap-y-2 border-t border-[var(--c-border)] pt-[var(--space)] text-[length:var(--fs-body)] sm:grid-cols-[max-content_1fr]">
            {card.details.map((d, i) => (
              <div key={`${i}-${d.label}`} className="contents">
                <dt className="text-[color:var(--c-muted)]">{d.label}</dt>
                <dd className="font-medium">{d.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {card.link ? (
          <p>
            <a href={card.link} className={btnPrimary}>
              {bt(lang, "entryLink")}
            </a>
          </p>
        ) : null}
      </article>
    </main>
  );
}

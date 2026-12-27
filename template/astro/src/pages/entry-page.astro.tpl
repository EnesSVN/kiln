---
import type { GetStaticPaths } from "astro";
import Blocks from "@/src/components/Blocks.astro";
import Layout from "@/src/layouts/Layout.astro";
import { EntryView } from "@/lib/EntryView";
import { collectionCards } from "@/lib/collections";
import { type PageSeo, absoluteUrl, collections, data, homeOf, languagesFor, notFoundChrome, posts } from "@/src/content";

/**
 * The page of each entry of one collection, at /<collection>/<entry>: the
 * entry's file in content/collections/ is built as static HTML, between
 * the site's shared blocks (menu, footer). Adding a file adds a page.
 */
export const getStaticPaths = (() => {
  const name = {{collectionNameJs}};
  const cards = collectionCards(collections().find((c) => c.name === name), data.meta.lang);
  return cards.map((card) => ({ params: { slug: card.slug }, props: { card } }));
}) satisfies GetStaticPaths;

/** The text as one line, cut at a word, for the page's description. */
function summary(text?: string): string | undefined {
  const line = text?.replace(/\s+/g, " ").trim();
  if (!line) return undefined;
  if (line.length <= 160) return line;
  const cut = [...line].slice(0, 157).join("");
  const space = cut.lastIndexOf(" ");
  return `${space > 100 ? cut.slice(0, space) : cut}…`;
}

const { card } = Astro.props;
const { before, after } = notFoundChrome();
// The language switch in the menu leads to the home pages.
const languages = languagesFor(homeOf(data.meta.lang));
const image = card.image?.src && !/\.svg($|[?#])/i.test(card.image.src) ? card.image.src : data.meta.ogImage;
const seo: PageSeo = {
  title: `${card.title} | ${data.meta.title}`,
  description: summary(card.text) || data.meta.description || undefined,
  canonical: absoluteUrl(card.page ?? "/"),
  type: "article",
  image: image ? absoluteUrl(image) : undefined,
  noindex: false,
};
---

<Layout seo={seo}>
  <Blocks nodes={before} posts={posts} lang={data.meta.lang} languages={languages} />
  <EntryView card={card} lang={data.meta.lang} />
  <Blocks nodes={after} posts={posts} lang={data.meta.lang} languages={languages} />
</Layout>

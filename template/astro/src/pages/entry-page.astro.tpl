---
import type { GetStaticPaths } from "astro";
import Blocks from "@/src/components/Blocks.astro";
import Layout from "@/src/layouts/Layout.astro";
import { EntryView } from "@/lib/EntryView";
import { collectionCards } from "@/lib/collections";
import { type PageSeo, absoluteUrl, collections, data, notFoundChrome, posts } from "@/src/content";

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

const { card } = Astro.props;
const { before, after } = notFoundChrome();
const image = card.image?.src && !/\.svg($|[?#])/i.test(card.image.src) ? card.image.src : data.meta.ogImage;
const seo: PageSeo = {
  title: `${card.title} | ${data.meta.title}`,
  description: card.text?.slice(0, 160) || data.meta.description || undefined,
  canonical: absoluteUrl(card.page ?? "/"),
  type: "article",
  image: image ? absoluteUrl(image) : undefined,
  noindex: false,
};
---

<Layout seo={seo}>
  <Blocks nodes={before} posts={posts} lang={data.meta.lang} />
  <EntryView card={card} lang={data.meta.lang} />
  <Blocks nodes={after} posts={posts} lang={data.meta.lang} />
</Layout>

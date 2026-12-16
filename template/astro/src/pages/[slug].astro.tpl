---
import type { GetStaticPaths } from "astro";
import Blocks from "../components/Blocks.astro";
import Layout from "../layouts/Layout.astro";
import { blogPostingJsonLd, data, pageBySlug, pageSeo, postFor, posts } from "../content";

/**
 * Ana sayfa dışındaki sayfalar: content/site.json'daki her sayfa kendi
 * adresinde ("/hakkimizda") build sırasında statik HTML olarak üretilir.
 * Listede olmayan adres 404 verir.
 */
export const getStaticPaths = (() =>
  data.pages.filter((p) => p.slug).map((p) => ({ params: { slug: p.slug } }))) satisfies GetStaticPaths;

const page = pageBySlug(Astro.params.slug!)!;
---

<Layout seo={pageSeo(page)} jsonLd={blogPostingJsonLd(page)}>
  <Blocks nodes={page.nodes} posts={posts} post={postFor(page)} />
</Layout>

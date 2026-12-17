---
import type { GetStaticPaths } from "astro";
import Blocks from "@/src/components/Blocks.astro";
import Layout from "@/src/layouts/Layout.astro";
import {
  blogPostingJsonLd,
  languagesFor,
  pageByRoute,
  pageLang,
  pageSeo,
  postFor,
  postsFor,
  routeParams,
} from "@/src/content";

/**
 * Ana sayfa dışındaki sayfalar: content/site.json'daki her sayfa kendi
 * adresinde ("/hakkimizda") build sırasında statik HTML olarak üretilir.
 * Listede olmayan adres 404 verir.
 */
export const getStaticPaths = (() =>
  routeParams({{routeLang}}).map((params) => ({ params }))) satisfies GetStaticPaths;

const page = pageByRoute(Astro.params.slug!{{routeLangTail}})!;
---

<Layout seo={pageSeo(page)} jsonLd={blogPostingJsonLd(page)}>
  <Blocks
    nodes={page.nodes}
    posts={postsFor(page)}
    post={postFor(page)}
    lang={pageLang(page)}
    languages={languagesFor(page)}
  />
</Layout>

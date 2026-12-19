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
 * Every page except the home page: each page in content/site.json is
 * generated as static HTML at its own address ("/about") at build time.
 * An address not in the list returns 404.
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

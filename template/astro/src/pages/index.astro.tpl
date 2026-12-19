---
import Blocks from "@/src/components/Blocks.astro";
import Layout from "@/src/layouts/Layout.astro";
import { languagesFor, pageBySlug, pageLang, pageSeo, postsFor } from "@/src/content";

/**
 * The home page. Generated as static HTML at build time; to change its
 * content, edit the page with an empty address ("slug") in
 * content/site.json. On a bilingual site the second language's home page
 * has the language code as its address ("en").
 */
const home = pageBySlug({{homeSlugJs}})!;
---

<Layout seo={pageSeo(home)}>
  <Blocks nodes={home.nodes} posts={postsFor(home)} lang={pageLang(home)} languages={languagesFor(home)} />
</Layout>

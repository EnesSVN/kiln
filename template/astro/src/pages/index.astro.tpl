---
import Blocks from "@/src/components/Blocks.astro";
import Layout from "@/src/layouts/Layout.astro";
import { languagesFor, pageBySlug, pageLang, pageSeo, postsFor } from "@/src/content";

/**
 * Ana sayfa. Build'de statik HTML olarak üretilir; içeriği değiştirmek için
 * content/site.json'da adresi ("slug") boş olan sayfayı düzenleyin. İki
 * dilli sitede ikinci dilin ana sayfasının adresi dilin kodu ("en").
 */
const home = pageBySlug({{homeSlugJs}})!;
---

<Layout seo={pageSeo(home)}>
  <Blocks nodes={home.nodes} posts={postsFor(home)} lang={pageLang(home)} languages={languagesFor(home)} />
</Layout>

---
import Blocks from "../components/Blocks.astro";
import Layout from "../layouts/Layout.astro";
import { pageBySlug, pageSeo, posts } from "../content";

/**
 * Ana sayfa. Build'de statik HTML olarak üretilir; içeriği değiştirmek için
 * content/site.json'da adresi ("slug") boş olan sayfayı düzenleyin.
 */
const home = pageBySlug("")!;
---

<Layout seo={pageSeo(home)}>
  <Blocks nodes={home.nodes} posts={posts} />
</Layout>

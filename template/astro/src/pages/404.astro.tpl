---
import Blocks from "../components/Blocks.astro";
import Layout from "../layouts/Layout.astro";
import { data, notFoundChrome, posts } from "../content";

/**
 * Bulunamayan adres. Barındırıcı bu dosyayı (dist/404.html) kendi menüsüz
 * sayfasının yerine gösteriyor: sitenin dilinde, ortak bloklarla.
 */
const { before, after } = notFoundChrome();
/** Sitenin dilinde metin; Türkçe değilse İngilizce. */
const METIN = {
  tr: {
    title: "Sayfa bulunamadı",
    body: "Aradığınız sayfa taşınmış ya da hiç var olmamış olabilir.",
    link: "Ana sayfaya dön",
  },
  en: {
    title: "Page not found",
    body: "The page you are looking for may have moved or never existed.",
    link: "Back to the home page",
  },
};
const yazi = (data.meta.lang ?? "").toLowerCase().startsWith("tr") ? METIN.tr : METIN.en;
const seo = { title: yazi.title, type: "website" as const, noindex: true };
---

<Layout seo={seo}>
  <Blocks nodes={before} posts={posts} />
  <main
    style="display:grid;place-content:center;gap:var(--space);min-height:50vh;padding:var(--pad-section) 24px;text-align:center"
  >
    <h1 style="font-family:var(--font-heading);font-size:var(--fs-h2)">{yazi.title}</h1>
    <p style="color:var(--c-muted)">{yazi.body}</p>
    <p><a href="/" style="color:var(--c-primary);text-decoration:underline">{yazi.link}</a></p>
  </main>
  <Blocks nodes={after} posts={posts} />
</Layout>

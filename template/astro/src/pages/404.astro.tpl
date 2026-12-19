---
import Blocks from "../components/Blocks.astro";
import Layout from "../layouts/Layout.astro";
import { data, notFoundChrome, posts } from "../content";

/**
 * An address that was not found. The host shows this file (dist/404.html)
 * instead of its own page with no menu: in the site's language, with the
 * shared blocks.
 */
const { before, after } = notFoundChrome();
/** Text in the site's language; English unless the site is Turkish. */
const COPY = {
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
const copy = (data.meta.lang ?? "").toLowerCase().startsWith("tr") ? COPY.tr : COPY.en;
const seo = { title: copy.title, type: "website" as const, noindex: true };
---

<Layout seo={seo}>
  <Blocks nodes={before} posts={posts} />
  <main
    style="display:grid;place-content:center;gap:var(--space);min-height:50vh;padding:var(--pad-section) 24px;text-align:center"
  >
    <h1 style="font-family:var(--font-heading);font-size:var(--fs-h2)">{copy.title}</h1>
    <p style="color:var(--c-muted)">{copy.body}</p>
    <p><a href="/" style="color:var(--c-primary);text-decoration:underline">{copy.link}</a></p>
  </main>
  <Blocks nodes={after} posts={posts} />
</Layout>

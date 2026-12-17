import type { APIRoute } from "astro";
import { absoluteUrl, altLang, data, languageAlternates, pagePath } from "../content";

/** XML'de anlamı olan beş karakter. */
function xml(metin: string): string {
  return metin
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Her sayfa bir satır; ana sayfa en önemlisi. Arama motorlarından
 * gizlenen sayfalar (noindex) listeye girmez. Blog yazılarının değişme
 * tarihi yayın tarihleri; öteki sayfalara tarih yazılmıyor (her build'de
 * "şimdi" demek, içerik değişmese de arama motorlarını yanıltıyordu).
 * İki dilli sitede her satır sayfanın öteki dildeki hâlini de söylüyor
 * (hreflang).
 */
export const GET: APIRoute = () => {
  const satirlar = data.pages
    .filter((page) => !page.noindex)
    .map(
      (page) =>
        "  <url>\n" +
        `    <loc>${xml(absoluteUrl(pagePath(page)))}</loc>\n` +
        (page.post ? `    <lastmod>${page.post.date}T00:00:00.000Z</lastmod>\n` : "") +
        "    <changefreq>monthly</changefreq>\n" +
        `    <priority>${page.slug ? "0.8" : "1"}</priority>\n` +
        languageAlternates(page)
          .map((e) => `    <xhtml:link rel="alternate" hreflang="${xml(e.lang)}" href="${xml(absoluteUrl(e.path))}"/>\n`)
          .join("") +
        "  </url>",
    );
  const govde =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${altLang ? ' xmlns:xhtml="http://www.w3.org/1999/xhtml"' : ""}>\n` +
    `${satirlar.join("\n")}\n` +
    "</urlset>\n";
  return new Response(govde, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};

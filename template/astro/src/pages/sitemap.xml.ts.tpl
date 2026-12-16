import type { APIRoute } from "astro";
import { absoluteUrl, data, pagePath } from "../content";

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
 * tarihi yayın tarihleri; öteki sayfalarınki build anı.
 */
export const GET: APIRoute = () => {
  const simdi = new Date().toISOString();
  const satirlar = data.pages
    .filter((page) => !page.noindex)
    .map(
      (page) =>
        "  <url>\n" +
        `    <loc>${xml(absoluteUrl(pagePath(page)))}</loc>\n` +
        `    <lastmod>${page.post ? `${page.post.date}T00:00:00.000Z` : simdi}</lastmod>\n` +
        "    <changefreq>monthly</changefreq>\n" +
        `    <priority>${page.slug ? "0.8" : "1"}</priority>\n` +
        "  </url>",
    );
  const govde =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    `${satirlar.join("\n")}\n` +
    "</urlset>\n";
  return new Response(govde, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};

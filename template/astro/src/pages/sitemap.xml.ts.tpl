import type { APIRoute } from "astro";
import { absoluteUrl, altLang, data{{entrySitemapImport}}, languageAlternates, pagePath } from "../content";

/** The five characters that mean something in XML. */
function xml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * One entry per page; the home page matters most. Pages hidden from
 * search engines (noindex) are left out. A blog post's last-modified date
 * is its publication date; other pages get no date (saying "now" on every
 * build, even when nothing changed, misled search engines). On a bilingual
 * site each entry also names the page's version in the other language
 * (hreflang).
 */
export const GET: APIRoute = () => {
  const lines = data.pages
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
    ){{entrySitemap}};
  const body =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${altLang ? ' xmlns:xhtml="http://www.w3.org/1999/xhtml"' : ""}>\n` +
    `${lines.join("\n")}\n` +
    "</urlset>\n";
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};

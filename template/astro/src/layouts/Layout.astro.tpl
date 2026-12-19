---
{{fontComponentImport}}import { data, jsonLdHtml, localBusinessJsonLd, type PageSeo } from "../content";
import "../styles/globals.css";

interface Props {
  seo: PageSeo;
  /** Sayfaya özel ek JSON-LD (yazı sayfasında BlogPosting). */
  jsonLd?: Record<string, unknown> | null;
}

const { seo, jsonLd } = Astro.props;
const business = localBusinessJsonLd();
const themeColor = data.tokens?.colors?.primary;

/**
 * <head>'de senkron çalışır: CSS gizlemesi bu sınıfa bağlı. Script hiç
 * çalışmazsa (JS kapalı, eklenti engelledi) metin gizlenmeden görünür.
 */
const JS_FLAG = 'document.documentElement.classList.add("js")';

/**
 * Görünürlük gözlemcisi — <body> SONUNDA, ertelenmemiş satır içi script.
 * Parser oraya ulaştığında elemanlar ayrıştırılmış oluyor; ekranın
 * üstündeki bloklar framework paketlerini beklemeden açılıyor.
 *
 * Kırık görsel: yer tutucuya düş. Hata olayı yükselmiyor ama YAKALAMA
 * evresinde dinlenebiliyor; ek paket gerekmiyor.
 */
const REVEAL_BOOTSTRAP = `
(function () {
  var els = document.querySelectorAll('[data-anim][data-trigger="scroll"]');
  if (!window.IntersectionObserver) {
    for (var i = 0; i < els.length; i++) els[i].dataset.visible = "true";
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var once = e.target.dataset.once !== "false";
      if (e.isIntersecting) {
        e.target.dataset.visible = "true";
        if (once) io.unobserve(e.target);
      } else if (!once) {
        delete e.target.dataset.visible;
      }
    });
  }, { threshold: 0.15 });
  for (var j = 0; j < els.length; j++) io.observe(els[j]);
})();

document.addEventListener(
  "error",
  function (e) {
    var el = e.target;
    if (el && el.tagName === "IMG") el.setAttribute("data-broken", "");
  },
  true
);
`;
---

<html lang={seo.lang ?? data.meta.lang}>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{seo.title}</title>
    {seo.description && <meta name="description" content={seo.description} />}
    {seo.canonical && <link rel="canonical" href={seo.canonical} />}
    {seo.alternates?.map((a) => <link rel="alternate" hreflang={a.lang} href={a.href} />)}
    {seo.alternates?.[0] && <link rel="alternate" hreflang="x-default" href={seo.alternates[0].href} />}
    {seo.noindex && <meta name="robots" content="noindex, follow" />}
    <meta property="og:title" content={seo.title} />
    {seo.description && <meta property="og:description" content={seo.description} />}
    {seo.canonical && <meta property="og:url" content={seo.canonical} />}
    <meta property="og:site_name" content={data.meta.title} />
    <meta property="og:type" content={seo.type} />
    {seo.publishedTime && <meta property="article:published_time" content={seo.publishedTime} />}
    {seo.image && <meta property="og:image" content={seo.image} />}
    {seo.image && <meta property="og:image:alt" content={seo.title} />}
    <meta name="twitter:card" content={seo.image ? "summary_large_image" : "summary"} />
    {themeColor && <meta name="theme-color" content={themeColor} />}
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.svg" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="sitemap" href="/sitemap.xml" />
{{fontTags}}    <script is:inline set:html={JS_FLAG} />
  </head>
  <body>
    <slot />
    <script is:inline set:html={REVEAL_BOOTSTRAP} />
    {business && <script type="application/ld+json" is:inline set:html={jsonLdHtml(business)} />}
    {jsonLd && <script type="application/ld+json" is:inline set:html={jsonLdHtml(jsonLd)} />}
  </body>
</html>

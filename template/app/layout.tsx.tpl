import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
{{fontImport}}import { data, jsonLdHtml } from "./content";
import { SITE_URL } from "./site-url";
import "./globals.css";

/**
 * metadataBase lives in the ROOT layout.
 *
 * In page.tsx, routes without their own metadata (like /_not-found) did not
 * inherit it, and the build warned once opengraph-image was added. Defined
 * at the root, every route inherits it.
 */
export const metadata: Metadata = { metadataBase: new URL(SITE_URL) };

/**
 * Since Next 15, themeColor belongs in viewport, not metadata; putting it
 * in metadata makes the build warn. It lives in the root layout so every
 * page inherits it.
 */
export const viewport: Viewport = {
  themeColor: {{primaryColorJs}},
};

{{fontDeclarations}}
/**
 * Runs synchronously in <head>: the CSS hiding depends on this class. If the
 * script never runs (JS off, blocked by an extension) the text shows unhidden.
 */
const JS_FLAG = 'document.documentElement.classList.add("js")';

/**
 * Visibility observer — a non-deferred inline script at the END of <body>.
 *
 * DOMContentLoaded is NOT used: it waits for the deferred (defer/module)
 * framework bundles, which takes ~4.9 s with 4x CPU throttling. During that
 * time the blocks above the fold stayed at opacity:0 and held back LCP
 * (measured in Lighthouse). An inline script at the end of body runs as
 * soon as the parser reaches it — the elements are already parsed.
 *
 * Broken images fall back to the placeholder. onError would need a client
 * component; the only one in the output is the Carousel, and we keep it
 * that way. The error event does not bubble, but it can be caught in the
 * CAPTURE phase — the same inline script handles it, with no extra bundle
 * sent to the browser. (This note lives here rather than inside the script,
 * where it would be sent to every visitor.)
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

/**
 * If a business name is filled in, a JSON-LD LocalBusiness is rendered. The
 * name is required by schema.org: without it, a phone or address alone is
 * not rendered.
 */
function localBusinessJsonLd() {
  const b = data.meta.business;
  if (!b?.name?.trim()) return null;

  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: b.name,
    ...(b.phone ? { telephone: b.phone } : {}),
    ...(b.address
      ? { address: { "@type": "PostalAddress", streetAddress: b.address } }
      : {}),
    ...(b.geo
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: b.geo[0],
            longitude: b.geo[1],
          },
        }
      : {}),
  };
}

/**
 * The shared shell of the pages: <html>, <head>, scripts. lang is the
 * page's language; on a bilingual site each language's root layout passes
 * its own.
 */
export function RootLayout({ children, lang = data.meta.lang }: { children: ReactNode; lang?: string }) {
  const jsonLd = localBusinessJsonLd();

  return (
    // suppressHydrationWarning: the script in <head> adds the "js" class to
    // <html> BEFORE hydration; this server/client className difference is the
    // only expected one.
    <html
      lang={lang}
      className={rootClassName}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: JS_FLAG }} />
      </head>
      <body>
        {children}
        <script dangerouslySetInnerHTML={{ __html: REVEAL_BOOTSTRAP }} />
        {jsonLd ? (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }}
          />
        ) : null}
      </body>
    </html>
  );
}
{{rootLayout}}
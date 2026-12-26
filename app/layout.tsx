import type { Metadata } from "next";
import "./globals.css";

/**
 * Runs synchronously in <head>: the CSS hiding depends on this class. If
 * the script never runs (JS off, blocked by an extension), the text shows
 * without being hidden.
 */
const JS_FLAG = 'document.documentElement.classList.add("js")';

/**
 * Visibility observer — an inline, non-deferred script at the END of <body>.
 *
 * DOMContentLoaded is NOT USED: that event waits for the deferred
 * (defer/module) framework bundles to run and takes ~4.9 s under a 4x CPU
 * throttle. During that time the blocks at the top of the screen stayed at
 * opacity:0 and held up LCP (measured in Lighthouse). An inline script at
 * the end of the body runs as soon as the parser reaches it — the elements
 * are already parsed.
 */
const REVEAL_BOOTSTRAP = `
window.__kilnReveal = function () {
  var els = document.querySelectorAll('[data-anim][data-trigger="scroll"]:not([data-observed])');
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
  for (var j = 0; j < els.length; j++) {
    els[j].dataset.observed = "1";
    io.observe(els[j]);
  }
};
/* /preview/current renders the site from localStorage ON THE CLIENT: when
   this script runs there are no blocks yet, none is observed and the page
   looked empty. The function hangs on window; that page calls it again
   once it has rendered. The logic stays in one place. */
window.__kilnReveal();

/* A broken image falls back to the placeholder.
   onError would need a client component (rule 6: "use client" only in the
   Carousel and the mobile menu). The error event does not bubble but can be
   heard in the CAPTURE phase, so the same inline script as the animation
   observer takes it on, with no extra bundle for the browser. */
document.addEventListener(
  "error",
  function (e) {
    var el = e.target;
    if (el && el.tagName === "IMG") el.setAttribute("data-broken", "");
  },
  true
);
`;

export const metadata: Metadata = {
  title: "Kiln",
  description:
    "Sürükle-bırak ile site kur, elle yazılmış gibi görünen bir Next.js repo'su indir.",
};

/**
 * The root layout's language is NOT FIXED.
 *
 * While it was fixed to "tr", the English landing page came out with
 * lang="tr"; CSS text-transform:uppercase followed the Turkish rule and
 * produced headings like "TYPE SİZE" and "BUSİNESS (JSON-LD)" in the
 * editor. Now the language comes from the page's own data: the landing
 * uses data/landing.json's meta.lang, and since /preview/[id] shares this
 * layout instead of its own, the page can also write the value onto
 * <html> so the demos there get the right language.
 */
import landing from "@/data/landing.json";

const ROOT_LANG = (landing as { meta?: { lang?: string } }).meta?.lang ?? "en";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The font variable classes are NOT HERE: putting them on the root layout
    // made every page preload all eight fonts in the catalog. Each page links
    // what it needs (see lib/fonts.ts · fontVariablesFor).
    <html
      lang={ROOT_LANG}
      className="h-full antialiased"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: JS_FLAG }} />
      </head>
      <body className="min-h-full">
        {children}
        <script dangerouslySetInnerHTML={{ __html: REVEAL_BOOTSTRAP }} />
      </body>
    </html>
  );
}

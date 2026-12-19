import type { Metadata } from "next";
import { Render } from "@/lib/render";
import { data, notFoundChrome } from "./content";
{{notFoundImport}}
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

export const metadata: Metadata = { title: copy.title };

/**
 * An address that was not found. Next's own 404 is in English, without the
 * site's menu or colors; this page is in the site's language, with the
 * shared blocks. Next adds noindex to this page by itself.
 */
export default function NotFound() {
  const { before, after } = notFoundChrome();
  return (
    {{notFoundOpen}}
      <Render nodes={before} lang={data.meta.lang} />
      <main
        style={{
          display: "grid",
          placeContent: "center",
          gap: "var(--space)",
          minHeight: "50vh",
          padding: "var(--pad-section) 24px",
          textAlign: "center",
        }}
      >
        <h1 style={{ fontFamily: "var(--font-heading)", fontSize: "var(--fs-h2)" }}>{copy.title}</h1>
        <p style={{ color: "var(--c-muted)" }}>{copy.body}</p>
        <p>
          <a href="/" style={{ color: "var(--c-primary)", textDecoration: "underline" }}>
            {copy.link}
          </a>
        </p>
      </main>
      <Render nodes={after} lang={data.meta.lang} />
    {{notFoundClose}}
  );
}

import type { Metadata } from "next";
import { Render } from "@/lib/render";
import { data, notFoundChrome } from "./content";
{{notFoundImport}}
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

export const metadata: Metadata = { title: yazi.title };

/**
 * Bulunamayan adres. Next'in kendi 404'ü İngilizce ve sitenin menüsü,
 * renkleri olmadan çıkıyordu; bu sayfa sitenin dilinde, ortak bloklarla.
 * Next bu sayfaya kendisi noindex ekliyor.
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
        <h1 style={{ fontFamily: "var(--font-heading)", fontSize: "var(--fs-h2)" }}>{yazi.title}</h1>
        <p style={{ color: "var(--c-muted)" }}>{yazi.body}</p>
        <p>
          <a href="/" style={{ color: "var(--c-primary)", textDecoration: "underline" }}>
            {yazi.link}
          </a>
        </p>
      </main>
      <Render nodes={after} lang={data.meta.lang} />
    {{notFoundClose}}
  );
}

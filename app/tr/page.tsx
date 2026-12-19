import type { Metadata } from "next";
import { Landing } from "../_landing/Landing";
import { COPY } from "../_landing/copy";

/** The landing page, in Turkish. See app/page.tsx. */
const m = COPY.tr;

export const metadata: Metadata = {
  title: m.meta.title,
  description: m.meta.description,
  alternates: { languages: { en: "/", tr: "/tr" } },
  openGraph: { title: m.meta.title, description: m.meta.description, type: "website", locale: "tr_TR" },
};

/* The root layout renders <html lang> with a single value (English). This
   page switches the language to Turkish while it is parsed, so screen
   readers and browser translation see the right language. <html> has
   suppressHydrationWarning. */
const LANG_SCRIPT = 'document.documentElement.lang="tr"';

export default function LandingTr() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: LANG_SCRIPT }} />
      <Landing locale="tr" />
    </>
  );
}

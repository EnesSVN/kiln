import type { Metadata } from "next";
import { Landing } from "../_tanitim/Tanitim";
import { COPY } from "../_tanitim/metin";

/** Tanıtım sayfası, Türkçe. Bkz. app/page.tsx. */
const m = COPY.tr;

export const metadata: Metadata = {
  title: m.meta.title,
  description: m.meta.description,
  alternates: { languages: { en: "/", tr: "/tr" } },
  openGraph: { title: m.meta.title, description: m.meta.description, type: "website", locale: "tr_TR" },
};

/* Kök layout <html lang>'i tek değerle basıyor (İngilizce). Bu sayfa
   ayrıştırılırken dili Türkçeye çeviriyor: ekran okuyucu ve tarayıcı
   çevirisi doğru dili görsün. <html>'de suppressHydrationWarning var. */
const LANG_SCRIPT = 'document.documentElement.lang="tr"';

export default function LandingTr() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: LANG_SCRIPT }} />
      <Landing locale="tr" />
    </>
  );
}

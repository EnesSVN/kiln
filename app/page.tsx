import type { Metadata } from "next";
import { Landing } from "./_landing/Landing";
import { COPY } from "./_landing/copy";

/**
 * Tanıtım sayfası, İngilizce. Türkçesi /tr'de; ikisi de app/_landing'deki
 * aynı bileşenleri kullanıyor, yalnızca metin değişiyor.
 */
const m = COPY.en;

export const metadata: Metadata = {
  title: m.meta.title,
  description: m.meta.description,
  alternates: { languages: { en: "/", tr: "/tr" } },
  openGraph: { title: m.meta.title, description: m.meta.description, type: "website", locale: "en_US" },
};

export default function LandingEn() {
  return <Landing locale="en" />;
}

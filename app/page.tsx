import type { Metadata } from "next";
import { Tanitim } from "./_tanitim/Tanitim";
import { METIN } from "./_tanitim/metin";

/**
 * Tanıtım sayfası, İngilizce. Türkçesi /tr'de; ikisi de app/_tanitim'deki
 * aynı bileşenleri kullanıyor, yalnızca metin değişiyor.
 */
const m = METIN.en;

export const metadata: Metadata = {
  title: m.meta.title,
  description: m.meta.description,
  alternates: { languages: { en: "/", tr: "/tr" } },
  openGraph: { title: m.meta.title, description: m.meta.description, type: "website", locale: "en_US" },
};

export default function TanitimEn() {
  return <Tanitim dil="en" />;
}

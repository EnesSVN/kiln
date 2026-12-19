import { Geist, Geist_Mono } from "next/font/google";

/**
 * Tanıtım sayfasının fontları. Editörün ve sitelerin font kataloğundan
 * (lib/fonts.ts) ayrı: bunlar yalnızca bu sayfaya bağlanıyor, indirilen
 * projelere gitmiyor.
 */
export const geist = Geist({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--tn-sans",
});

export const geistMono = Geist_Mono({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--tn-mono",
  preload: false,
});

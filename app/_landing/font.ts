import { Geist, Geist_Mono } from "next/font/google";

/**
 * The landing page's fonts. Separate from the font catalog of the editor
 * and the sites (lib/fonts.ts): these are linked only to this page and do
 * not go into downloaded projects.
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

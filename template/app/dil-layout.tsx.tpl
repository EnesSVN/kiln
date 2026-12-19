import type { ReactNode } from "react";
import { RootLayout } from "@/app/kok";

/**
 * Bir dilin sayfalarının kök düzeni. İki dilli sitede her dilin kendi
 * kök düzeni var: <html lang> sayfanın dilini söylüyor. Kabuğun kendisi
 * app/kok.tsx'te, iki dil için tek.
 */
export { metadata, viewport } from "@/app/kok";

export default function Layout({ children }: { children: ReactNode }) {
  return <RootLayout{{langAttr}}>{children}</RootLayout>;
}

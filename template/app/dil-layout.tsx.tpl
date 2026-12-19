import type { ReactNode } from "react";
import { RootLayout } from "@/app/kok";

/**
 * Root layout for one language's pages. On a bilingual site each language
 * has its own root layout, so <html lang> states the page's language. The
 * shell itself lives in app/kok.tsx and is shared by both languages.
 */
export { metadata, viewport } from "@/app/kok";

export default function Layout({ children }: { children: ReactNode }) {
  return <RootLayout{{langAttr}}>{children}</RootLayout>;
}

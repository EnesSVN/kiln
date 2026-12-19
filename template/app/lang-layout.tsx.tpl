import type { ReactNode } from "react";
import { SiteShell } from "@/app/shell";

/**
 * Root layout for one language's pages. On a bilingual site each language
 * has its own root layout, so <html lang> states the page's language. The
 * shell itself lives in app/shell.tsx and is shared by both languages.
 */
export { metadata, viewport } from "@/app/shell";

export default function Layout({ children }: { children: ReactNode }) {
  return <SiteShell{{langAttr}}>{children}</SiteShell>;
}

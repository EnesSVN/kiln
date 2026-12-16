import type { Metadata } from "next";
import { Render } from "@/lib/render";
import { data, pageBySlug, pageMetadata } from "./content";

const home = pageBySlug("")!;

export const metadata: Metadata = pageMetadata(home);

/**
 * Ana sayfa. Tamamı sunucuda render edilir; içeriği değiştirmek için
 * content/site.json'da adresi ("slug") boş olan sayfayı düzenleyin.
 */
export default function Page() {
  return <Render nodes={home.nodes} lang={data.meta.lang} />;
}

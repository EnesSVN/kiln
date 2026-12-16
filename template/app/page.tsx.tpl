import type { Metadata } from "next";
import { Render } from "@/lib/render";
import { data, pageBySlug } from "./content";

const home = pageBySlug("")!;

export const metadata: Metadata = {
  title: data.meta.title,
  description: data.meta.description,
  alternates: { canonical: "/" },
  openGraph: {
    title: data.meta.title,
    description: data.meta.description,
    type: "website",
    ...(data.meta.ogImage ? { images: [data.meta.ogImage] } : {}),
  },
  twitter: { card: "summary_large_image" },
};

/**
 * Ana sayfa. Tamamı sunucuda render edilir; içeriği değiştirmek için
 * content/site.json'da adresi ("slug") boş olan sayfayı düzenleyin.
 */
export default function Page() {
  return <Render nodes={home.nodes} lang={data.meta.lang} />;
}

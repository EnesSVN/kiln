import type { Metadata } from "next";
import { Render } from "@/lib/render";
import { languagesFor, pageBySlug, pageLang, pageMetadata, postsFor } from "@/app/content";

const home = pageBySlug({{homeSlugJs}})!;

export const metadata: Metadata = pageMetadata(home);

/**
 * Ana sayfa. Tamamı sunucuda render edilir; içeriği değiştirmek için
 * content/site.json'da adresi ("slug") boş olan sayfayı düzenleyin. İki
 * dilli sitede ikinci dilin ana sayfasının adresi dilin kodu ("en").
 */
export default function Page() {
  // posts: ana sayfaya "son yazılar" için bir Blog yazıları bloğu konabilir.
  return <Render nodes={home.nodes} lang={pageLang(home)} posts={postsFor(home)} languages={languagesFor(home)} />;
}

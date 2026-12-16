import { blocks } from "@/blocks";
import type { PostSummary, SiteNode } from "./types";

/**
 * Kısa bir renderer. Studio önizlemesinde ve indirilen repo'da aynı
 * dosya, aynı davranış.
 *
 * posts ve post site.json'daki bir bloğun verisi değil, sitenin kendisinden
 * çıkıyor (lib/posts.ts): yazı listesi bütün yazıları, yazı başlığı açık
 * sayfanın yazısını istiyor. Yalnızca o iki bloğa veriliyor; geri kalanlar
 * bunları hiç görmüyor.
 */
export function Render({
  nodes,
  lang,
  posts,
  post,
}: {
  nodes: SiteNode[];
  lang?: string;
  posts?: PostSummary[];
  post?: PostSummary;
}) {
  return (
    <>
      {nodes.map((n) => {
        const Block = blocks[n.type];
        if (!Block) {
          if (process.env.NODE_ENV !== "production") {
            console.warn(`[render] bilinmeyen blok: ${n.type}`);
          }
          return null;
        }
        // id prop olarak da geçiliyor: bazı bloklar (mobil menü) sayfada
        // benzersiz bir CSS hedefi (#id) üretmek için buna ihtiyaç duyuyor.
        // Puck tuvalinde aynı prop'u Puck'ın kendisi veriyor, yani iki
        // ortamda da aynı isimle geliyor.
        //
        // lang SPREAD'DEN SONRA: sitenin dili blok verisiyle ezilemesin.
        // Bloklar bunu yalnızca kendi sabit metinleri için kullanıyor
        // (lib/block-text.ts); kullanıcının yazdığı hiçbir şey buna bakmaz.
        const ek =
          n.type === "BlogList" ? { posts: posts ?? [] } : n.type === "PostHeader" ? { post } : null;
        return <Block key={n.id} id={n.id} {...n.props} {...ek} lang={lang} />;
      })}
    </>
  );
}

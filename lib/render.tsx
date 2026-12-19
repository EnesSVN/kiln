import { blocks } from "@/blocks";
import { appearanceAttributes } from "./appearance";
import type { LanguageLink, PostSummary, SiteNode } from "./types";

/**
 * Kısa bir renderer. Studio önizlemesinde ve indirilen repo'da aynı
 * dosya, aynı davranış.
 *
 * posts ve post site.json'daki bir bloğun verisi değil, sitenin kendisinden
 * çıkıyor (lib/posts.ts): yazı listesi bütün yazıları, yazı başlığı açık
 * sayfanın yazısını istiyor. Yalnızca o iki bloğa veriliyor; geri kalanlar
 * bunları hiç görmüyor.
 *
 * languages: sayfanın dilleri ve öteki dildeki karşılığı — yalnızca dil
 * seçici bloğuna gidiyor. Tek dilli sitede boş.
 *
 * custom: kendi blokların, yalnızca studio'da. İndirilen projede onlar
 * blocks/index.ts'e kayıtlı olduğundan bu prop hiç verilmiyor.
 */
export function Render({
  nodes,
  lang,
  posts,
  post,
  languages,
  custom,
}: {
  nodes: SiteNode[];
  lang?: string;
  posts?: PostSummary[];
  post?: PostSummary;
  languages?: LanguageLink[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  custom?: Record<string, React.ComponentType<any>>;
}) {
  return (
    <>
      {nodes.map((n) => {
        const Block = blocks[n.type] ?? custom?.[n.type];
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
        const extra =
          n.type === "BlogList"
            ? { posts: posts ?? [] }
            : n.type === "PostHeader"
              ? { post }
              : n.type === "LanguageSwitch"
                ? { languages: languages ?? [] }
                : null;
        const block = <Block key={n.id} id={n.id} {...n.props} {...extra} lang={lang} />;
        // Görünüm ayarı yoksa sarıcı da yok: eski sayfalar birebir aynı.
        const g = appearanceAttributes(n.props.appearance as Parameters<typeof appearanceAttributes>[0]);
        return g ? (
          <div key={n.id} {...g}>
            {block}
          </div>
        ) : (
          block
        );
      })}
    </>
  );
}

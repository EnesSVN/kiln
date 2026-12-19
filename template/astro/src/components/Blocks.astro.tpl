---
import { blocks } from "@/blocks";
import { appearanceAttributes } from "@/lib/appearance";
{{islandImports}}import type { LanguageLink, PostSummary, SiteNode } from "@/lib/types";
import { data } from "../content";

interface Props {
  nodes: SiteNode[];
  posts: PostSummary[];
  post?: PostSummary;
  /** Sayfanın dili; yoksa sitenin dili. */
  lang?: string;
  /** Dil seçicinin satırları (iki dilli sitede). */
  languages?: LanguageLink[];
}

const { nodes, posts, post, languages = [] } = Astro.props;
const lang = Astro.props.lang ?? data.meta.lang;

/**
 * Bir sayfanın blokları, sırayla. Her blok build'de düz HTML'e çevriliyor.
 *
 * posts ve post site.json'daki bir bloğun verisi değil, sitenin kendisinden
 * çıkıyor (lib/posts.ts): yazı listesi bütün yazıları, yazı başlığı açık
 * sayfanın yazısını istiyor. Yalnızca o iki bloğa veriliyor. languages da
 * öyle: yalnızca dil seçiciye.
 *
 * lang SPREAD'DEN SONRA: sitenin dili blok verisiyle ezilemesin. id de
 * prop olarak geçiyor: mobil menü sayfada benzersiz bir #id hedefi kuruyor.
 *
 * Kaydırmalı galeri (Carousel) varsa aşağıda client:visible ile ayrıca
 * çiziliyor: ekrana girince tarayıcıda canlanıyor. Öteki bloklar tarayıcıya
 * JavaScript taşımıyor.
 */
function extraProps(type: string) {
  if (type === "BlogList") return { posts };
  if (type === "PostHeader") return { post };
  if (type === "LanguageSwitch") return { languages };
  return {};
}
---

{
  nodes.map((n) => {
    const Block = blocks[n.type];
    if (!Block) return null;
    const g = appearanceAttributes(n.props.appearance);
    return g ? (
      <div {...g}>
        {{{islandBranches}}<Block id={n.id} {...n.props} {...extraProps(n.type)} lang={lang} />}
      </div>
    ) : (
      {{islandBranches}}<Block id={n.id} {...n.props} {...extraProps(n.type)} lang={lang} />
    );
  })
}

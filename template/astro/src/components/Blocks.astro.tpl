---
import { blocks } from "@/blocks";
{{islandImports}}import type { PostSummary, SiteNode } from "@/lib/types";
import { data } from "../content";

interface Props {
  nodes: SiteNode[];
  posts: PostSummary[];
  post?: PostSummary;
}

const { nodes, posts, post } = Astro.props;
const lang = data.meta.lang;

/**
 * Bir sayfanın blokları, sırayla. Her blok build'de düz HTML'e çevriliyor.
 *
 * posts ve post site.json'daki bir bloğun verisi değil, sitenin kendisinden
 * çıkıyor (lib/posts.ts): yazı listesi bütün yazıları, yazı başlığı açık
 * sayfanın yazısını istiyor. Yalnızca o iki bloğa veriliyor.
 *
 * lang SPREAD'DEN SONRA: sitenin dili blok verisiyle ezilemesin. id de
 * prop olarak geçiyor: mobil menü sayfada benzersiz bir #id hedefi kuruyor.
 *
 * Kaydırmalı galeri (Carousel) varsa aşağıda client:visible ile ayrıca
 * çiziliyor: ekrana girince tarayıcıda canlanıyor. Öteki bloklar tarayıcıya
 * JavaScript taşımıyor.
 */
function ekProplar(type: string) {
  if (type === "BlogList") return { posts };
  if (type === "PostHeader") return { post };
  return {};
}
---

{
  nodes.map((n) => {
    const Block = blocks[n.type];
    if (!Block) return null;
{{islandBranches}}    return <Block id={n.id} {...n.props} {...ekProplar(n.type)} lang={lang} />;
  })
}

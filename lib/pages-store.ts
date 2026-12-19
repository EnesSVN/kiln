"use client";

import { useSyncExternalStore } from "react";
import { sameLangPages, langLinks, pagePath } from "./pages-core.mjs";
import { postSummaries } from "./posts";
import type { LanguageLink, PostSummary, Site } from "./types";

/**
 * Sitenin sayfaları — bağlantı alanının okuduğu canlı kopya.
 *
 * Neden ayrı depo? Bağlantı alanı (puck/fields/LinkField.tsx) Puck'ın
 * içinde çalışıyor ve yalnızca AÇIK sayfanın verisini görüyor. Menüye
 * "/hakkimizda" ya da "/surec#sss" yazan kullanıcıya öteki sayfaları ve
 * bölümlerini önermek için sitenin geri kalanı da lazım. lock-store ile
 * aynı desen: kaynak veri Site.pages, bu depo onun özeti.
 *
 * Studio'ya ait; çıktıya gitmiyor.
 */

export type PageSummary = {
  slug: string;
  title: string;
  /** "/" ya da "/hakkimizda". */
  path: string;
  /** Sayfadaki bölüm kimlikleri (anchorId). */
  anchors: string[];
  /** Blok sayısı — sayfalar paneli gösteriyor. */
  blocks: number;
};

export type PagesState = {
  /** Editörde açık sayfanın slug'ı. */
  active: string;
  pages: PageSummary[];
  /** Açık sayfada olup başka sayfalarda da bulunan blokların kimlikleri. */
  sharedIds: string[];
  /**
   * Blog yazıları, en yeni üstte — tuvaldeki "Blog yazıları" bloğu ve
   * "Yazı başlığı" okuyor. İndirilen projede aynı özeti Render veriyor.
   */
  posts: PostSummary[];
  /** Açık sayfa bir yazıysa onun özeti. */
  activePost?: PostSummary;
  /** Açık sayfanın dil seçicisi — tek dilli sitede boş. */
  langs: LanguageLink[];
};

const EMPTY: PagesState = { active: "", pages: [], sharedIds: [], posts: [], langs: [] };

let status: PagesState = EMPTY;
const subscribers = new Set<() => void>();

/** Siteden özeti çıkarır; editör her yerleştirmede ve sayfa işleminde çağırıyor. */
export function setPages(site: Site | null, active: string): void {
  const prev = status;
  if (!site) {
    status = EMPTY;
  } else {
    const open = site.pages.find((p) => p.slug === active);
    const key = (n: { type: string; id: string }) => `${n.type}\u0000${n.id}`;
    // İki dilli sitede liste yalnızca açık sayfanın dilindeki yazılar.
    const posts = postSummaries(sameLangPages(site.pages, active, site.meta));
    const others = new Set(
      site.pages.filter((p) => p.slug !== active).flatMap((p) => p.nodes.map(key)),
    );
    status = {
      active,
      pages: site.pages.map((p) => ({
        slug: p.slug,
        title: p.title,
        path: pagePath(p.slug),
        blocks: p.nodes.length,
        anchors: [
          ...new Set(
            p.nodes
              .map((n) => (n.props as { anchorId?: unknown }).anchorId)
              .filter((a): a is string => typeof a === "string" && a.trim().length > 0),
          ),
        ].sort(),
      })),
      sharedIds: (open?.nodes ?? []).filter((n) => others.has(key(n))).map((n) => n.id),
      posts,
      activePost: posts.find((y) => y.slug === active),
      langs: langLinks(site.pages, active, site.meta),
    };
  }
  // Her tuşa basışta çağrılıyor; özet değişmediyse alanlar yeniden çizilmesin.
  if (JSON.stringify(prev) === JSON.stringify(status)) {
    status = prev;
    return;
  }
  subscribers.forEach((f) => f());
}

export function usePages(): PagesState {
  return useSyncExternalStore(
    (f) => {
      subscribers.add(f);
      return () => subscribers.delete(f);
    },
    () => status,
    () => EMPTY,
  );
}

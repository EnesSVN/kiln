"use client";

import { useSyncExternalStore } from "react";
import { ayniDildekiler, dilBaglantilari, sayfaYolu } from "./pages-core.mjs";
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

export type SayfaOzeti = {
  slug: string;
  title: string;
  /** "/" ya da "/hakkimizda". */
  yol: string;
  /** Sayfadaki bölüm kimlikleri (anchorId). */
  capalar: string[];
  /** Blok sayısı — sayfalar paneli gösteriyor. */
  bloklar: number;
};

export type SayfaDurumu = {
  /** Editörde açık sayfanın slug'ı. */
  aktif: string;
  sayfalar: SayfaOzeti[];
  /** Açık sayfada olup başka sayfalarda da bulunan blokların kimlikleri. */
  ortaklar: string[];
  /**
   * Blog yazıları, en yeni üstte — tuvaldeki "Blog yazıları" bloğu ve
   * "Yazı başlığı" okuyor. İndirilen projede aynı özeti Render veriyor.
   */
  yazilar: PostSummary[];
  /** Açık sayfa bir yazıysa onun özeti. */
  aktifYazi?: PostSummary;
  /** Açık sayfanın dil seçicisi — tek dilli sitede boş. */
  diller: LanguageLink[];
};

const BOS: SayfaDurumu = { aktif: "", sayfalar: [], ortaklar: [], yazilar: [], diller: [] };

let durum: SayfaDurumu = BOS;
const aboneler = new Set<() => void>();

/** Siteden özeti çıkarır; editör her yerleştirmede ve sayfa işleminde çağırıyor. */
export function setSayfalar(site: Site | null, aktif: string): void {
  const onceki = durum;
  if (!site) {
    durum = BOS;
  } else {
    const acik = site.pages.find((p) => p.slug === aktif);
    const anahtar = (n: { type: string; id: string }) => `${n.type}\u0000${n.id}`;
    // İki dilli sitede liste yalnızca açık sayfanın dilindeki yazılar.
    const yazilar = postSummaries(ayniDildekiler(site.pages, aktif, site.meta));
    const digerleri = new Set(
      site.pages.filter((p) => p.slug !== aktif).flatMap((p) => p.nodes.map(anahtar)),
    );
    durum = {
      aktif,
      sayfalar: site.pages.map((p) => ({
        slug: p.slug,
        title: p.title,
        yol: sayfaYolu(p.slug),
        bloklar: p.nodes.length,
        capalar: [
          ...new Set(
            p.nodes
              .map((n) => (n.props as { anchorId?: unknown }).anchorId)
              .filter((a): a is string => typeof a === "string" && a.trim().length > 0),
          ),
        ].sort(),
      })),
      ortaklar: (acik?.nodes ?? []).filter((n) => digerleri.has(anahtar(n))).map((n) => n.id),
      yazilar,
      aktifYazi: yazilar.find((y) => y.slug === aktif),
      diller: dilBaglantilari(site.pages, aktif, site.meta),
    };
  }
  // Her tuşa basışta çağrılıyor; özet değişmediyse alanlar yeniden çizilmesin.
  if (JSON.stringify(onceki) === JSON.stringify(durum)) {
    durum = onceki;
    return;
  }
  aboneler.forEach((f) => f());
}

export function useSayfalar(): SayfaDurumu {
  return useSyncExternalStore(
    (f) => {
      aboneler.add(f);
      return () => aboneler.delete(f);
    },
    () => durum,
    () => BOS,
  );
}

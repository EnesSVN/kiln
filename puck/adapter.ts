import type { Data } from "@puckeditor/core";
// Göreli yol: testler bu dosyayı tsc çıktısından koşuyor, "@/" orada çözülmüyor.
import { ANA_SAYFA, sayfaDugumleriniYaz } from "../lib/pages";
import type { Site, SiteNode } from "@/lib/types";

/**
 * Site <-> Puck Data çevirisi.
 *
 * İki şeklin tek farkı id'nin nerede durduğu:
 *   Site : { id, type, props }        — id props'un DIŞINDA
 *   Puck : { type, props: { ...props, id } } — id props'un İÇİNDE
 *
 * Şemayı Puck'ın şekline uydurmak kolay olurdu ama çıktı JSON'u
 * Puck'a bağlanırdı. Çeviri burada, sınırda kalıyor.
 *
 * DİKKAT: "id" bloklarda ayrılmış prop adı. Bir blok gerçekten `id` prop'u
 * alırsa bu çeviri onu yutar.
 */

/**
 * Puck bir seferde TEK sayfayı düzenliyor: o sayfanın blokları tuvale
 * gidiyor. meta, tokens ve öteki sayfalar Site'ta taşınıp aynen geri
 * konuyor.
 */
export function siteToPuckData(site: Site, slug: string = ANA_SAYFA): Data {
  const sayfa = site.pages.find((p) => p.slug === slug) ?? site.pages[0];
  return {
    root: { props: {} },
    content: sayfa.nodes.map((n) => ({
      type: n.type,
      props: { ...n.props, id: n.id },
    })),
    zones: {},
  };
}

/**
 * Tuvaldeki değişiklik -> Site. Ortak bloklar (aynı kimlikle öteki
 * sayfalarda da duran menü, alt bilgi) oralara da yazılıyor
 * (lib/pages.ts · sayfaDugumleriniYaz).
 */
export function puckDataToSite(data: Data, base: Site, slug: string = ANA_SAYFA): Site {
  const content = data.content ?? [];

  const nodes: SiteNode[] = content.map((item, i) => {
    const { id, ...props } = item.props as Record<string, unknown> & {
      id?: string;
    };
    return {
      id: typeof id === "string" && id ? id : `${item.type}-${i}`,
      type: item.type as string,
      props,
    };
  });

  return sayfaDugumleriniYaz(base, slug, nodes);
}

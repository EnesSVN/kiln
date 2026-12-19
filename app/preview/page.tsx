import { demoIds, loadDemo } from "@/lib/demos";
import { tumDugumler } from "@/lib/pages";
import { PreviewListesi } from "./PreviewListesi";

/**
 * Demoların listesi. Asıl önizleme /preview/[id]'de.
 *
 * Sayfa başlığı sabit "Önizlemeler — Kiln" idi. Sekme başlığı sunucuda
 * üretiliyor ve arayüz dilini göremiyor; iki dili de taşıyan nötr bir ad
 * kaldı, sayfanın içindeki metin PreviewListesi'nde çevriliyor.
 */
export const metadata = { title: "Kiln — demo" };

/** Sitenin kapak görseli: bulunan ilk fotoğraf (hero ya da galeri). */
function kapakGorseli(deger: unknown): string | undefined {
  if (Array.isArray(deger)) {
    for (const d of deger) {
      const k = kapakGorseli(d);
      if (k) return k;
    }
    return undefined;
  }
  if (!deger || typeof deger !== "object") return undefined;
  const o = deger as Record<string, unknown>;
  if (typeof o.src === "string" && /^\/.+\.(jpe?g|png|webp)$/i.test(o.src)) return o.src;
  for (const v of Object.values(o)) {
    const k = kapakGorseli(v);
    if (k) return k;
  }
  return undefined;
}

export default function PreviewIndex() {
  const demolar = demoIds().map((id) => {
    const site = loadDemo(id);
    return {
      id,
      baslik: site?.meta.title ?? id,
      aciklama: site?.meta.description ?? "",
      sayfa: site?.pages.length ?? 0,
      blok: site ? new Set(tumDugumler(site).map((n) => n.id)).size : 0,
      kapak: site ? kapakGorseli(site.pages.map((p) => p.nodes.map((n) => n.props))) : undefined,
    };
  });

  return <PreviewListesi demolar={demolar} />;
}

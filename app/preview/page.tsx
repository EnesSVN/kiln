import { demoIds, loadDemo } from "@/lib/demos";
import { allNodes } from "@/lib/pages";
import { PreviewList } from "./PreviewListesi";

/**
 * Demoların listesi. Asıl önizleme /preview/[id]'de.
 *
 * Sayfa başlığı sabit "Önizlemeler — Kiln" idi. Sekme başlığı sunucuda
 * üretiliyor ve arayüz dilini göremiyor; iki dili de taşıyan nötr bir ad
 * kaldı, sayfanın içindeki metin PreviewListesi'nde çevriliyor.
 */
export const metadata = { title: "Kiln — demo" };

/** Sitenin kapak görseli: bulunan ilk fotoğraf (hero ya da galeri). */
function coverImage(value: unknown): string | undefined {
  if (Array.isArray(value)) {
    for (const d of value) {
      const k = coverImage(d);
      if (k) return k;
    }
    return undefined;
  }
  if (!value || typeof value !== "object") return undefined;
  const o = value as Record<string, unknown>;
  if (typeof o.src === "string" && /^\/.+\.(jpe?g|png|webp)$/i.test(o.src)) return o.src;
  for (const v of Object.values(o)) {
    const k = coverImage(v);
    if (k) return k;
  }
  return undefined;
}

export default function PreviewIndex() {
  const demos = demoIds().map((id) => {
    const site = loadDemo(id);
    return {
      id,
      title: site?.meta.title ?? id,
      description: site?.meta.description ?? "",
      page: site?.pages.length ?? 0,
      block: site ? new Set(allNodes(site).map((n) => n.id)).size : 0,
      cover: site ? coverImage(site.pages.map((p) => p.nodes.map((n) => n.props))) : undefined,
    };
  });

  return <PreviewList demos={demos} />;
}

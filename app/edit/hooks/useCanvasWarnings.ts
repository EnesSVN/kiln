import { useEffect, useMemo, useState } from "react";
import type { Site } from "@/lib/types";

/**
 * Tuval uyarıları: birden çok h1 ve ölü bağlantılar. İkisinde de desen aynı —
 * engellemiyoruz, söylüyoruz.
 */
export function useCanvasWarnings(site: Site | null) {
  // Birden fazla h1 SEO'yu bozar; engellemiyoruz, uyarıyoruz (Kk4).
  const [h1Sayisi, setH1Sayisi] = useState(1);
  const [oluGizli, setOluGizli] = useState(false);

  // Tuvaldeki h1 sayısını izle. Veriden türetmek yerine DOM'dan sayıyoruz;
  // böylece ileride h1 basan yeni bir blok eklenince liste güncellemeye
  // gerek kalmıyor.
  useEffect(() => {
    const say = () => {
      const doc = document.querySelector("iframe")?.contentDocument;
      if (doc) setH1Sayisi(doc.querySelectorAll("h1").length);
    };
    const t = setInterval(say, 1200);
    return () => clearInterval(t);
  }, []);

  /**
   * Ölü bağlantılar.
   *
   * İki tür var: adresi boş olan (blok artık basmıyor ama kullanıcı
   * çekmecede etiketi görüyor ve çalıştığını sanıyor) ve sayfada karşılığı
   * olmayan bir çapaya işaret eden (#hizmetler yazılmış, o kimlikte bölüm
   * yok). İkincisi sessiz: bağlantı basılıyor, tıklanınca hiçbir şey olmuyor.
   */
  const oluBaglantilar = useMemo(() => {
    if (!site) return [];
    const capalar = new Set<string>();
    const baglantilar: { label: string; href: string }[] = [];
    const gez = (v: unknown) => {
      if (Array.isArray(v)) return v.forEach(gez);
      if (!v || typeof v !== "object") return;
      const o = v as Record<string, unknown>;
      if (typeof o.label === "string" && typeof o.href === "string") {
        baglantilar.push({ label: o.label, href: o.href });
      }
      Object.values(o).forEach(gez);
    };
    for (const n of site.nodes) {
      const a = (n.props as { anchorId?: unknown }).anchorId;
      if (typeof a === "string" && a) capalar.add(a);
      capalar.add(`kiln-basi-${n.id}`);
      gez(n.props);
    }
    return baglantilar.filter(
      (l) =>
        l.label.trim() &&
        (!l.href.trim() || (l.href.startsWith("#") && !capalar.has(l.href.slice(1)))),
    );
  }, [site]);

  return {
    h1Sayisi,
    kapatH1: () => setH1Sayisi(1),
    oluBaglantilar: oluGizli ? [] : oluBaglantilar,
    kapatOlu: () => setOluGizli(true),
  };
}

import { useEffect, useMemo, useState } from "react";
import { sayfaYolu } from "@/lib/pages";
import type { Site } from "@/lib/types";

/**
 * Tuval uyarıları: birden çok h1 ve ölü bağlantılar. İkisinde de desen aynı —
 * engellemiyoruz, söylüyoruz.
 */
export function useCanvasWarnings(site: Site | null, aktifSlug: string) {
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
   *
   * Çok sayfalı sitede "/hakkimizda" ve "/surec#sss" de denetleniyor:
   * sayfa var mı, varsa o bölüm orada mı. Yalnızca açık sayfanın blokları
   * gösteriliyor; kullanıcı düzeltebileceği yeri görsün.
   */
  const oluBaglantilar = useMemo(() => {
    if (!site) return [];
    const sayfa = site.pages.find((p) => p.slug === aktifSlug);
    if (!sayfa) return [];
    /** Her sayfanın bölüm kimlikleri, yoluna göre ("/", "/hakkimizda"). */
    const sayfaCapalari = new Map(
      site.pages.map((p) => [
        sayfaYolu(p.slug),
        new Set(
          p.nodes.flatMap((n) => {
            const a = (n.props as { anchorId?: unknown }).anchorId;
            return [`kiln-basi-${n.id}`, ...(typeof a === "string" && a ? [a] : [])];
          }),
        ),
      ]),
    );
    const capalar = sayfaCapalari.get(sayfaYolu(aktifSlug)) ?? new Set<string>();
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
    for (const n of sayfa.nodes) gez(n.props);
    /** "/surec#sss" → sayfa var mı, bölüm orada mı. Dosyalar (/belge.pdf) sayılmıyor. */
    const sayfaBaglantisiOlu = (href: string) => {
      if (!href.startsWith("/") || href.startsWith("//")) return false;
      const [adres, capa] = href.split("#");
      const yol = adres.split("?")[0].replace(/(.)\/$/, "$1");
      const hedef = sayfaCapalari.get(yol);
      if (!hedef) return !/\.[a-z0-9]{2,5}$/i.test(yol);
      return Boolean(capa) && !hedef.has(capa);
    };
    return baglantilar.filter(
      (l) =>
        l.label.trim() &&
        (!l.href.trim() ||
          (l.href.startsWith("#") && !capalar.has(l.href.slice(1))) ||
          sayfaBaglantisiOlu(l.href)),
    );
  }, [site, aktifSlug]);

  return {
    h1Sayisi,
    kapatH1: () => setH1Sayisi(1),
    oluBaglantilar: oluGizli ? [] : oluBaglantilar,
    kapatOlu: () => setOluGizli(true),
  };
}

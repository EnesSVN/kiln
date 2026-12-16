import { useEffect, useState } from "react";
import { blocks } from "@/blocks";
import { type DerlenmisBlok, ozelBlokCss, ozelBloklariDerle } from "@/lib/ozel-blok";
import { setOzelCss } from "@/lib/ozel-store";
import type { CustomBlock } from "@/lib/types";

export type OzelDurum = {
  /** Sitenin kendi blokları derlendi mi? Derlenene kadar tuval kurulmuyor. */
  hazir: boolean;
  derlenen: DerlenmisBlok[];
  /** Derlenemeyenlerin adları (tuvalde yer tutucu olarak duruyorlar). */
  hatali: string[];
};

const BOS: CustomBlock[] = [];

/**
 * Sitenin kendi bloklarını derler (lib/ozel-blok.ts) ve tuvalin CSS'ini
 * kurar. Liste değişmedikçe (aynı dizi) yeniden derlemiyor; derleme sonucu
 * kaynağa göre önbellekte zaten.
 *
 * Kendi bloğu olmayan bir sitede TypeScript ve Tailwind hiç yüklenmez.
 */
export function useOzelBloklar(custom: CustomBlock[] | undefined, siteVar: boolean): OzelDurum {
  const liste = custom ?? BOS;
  const [durum, setDurum] = useState<OzelDurum & { liste: CustomBlock[] | null }>({
    hazir: false,
    derlenen: [],
    hatali: [],
    liste: null,
  });

  useEffect(() => {
    if (!siteVar) return;
    let iptal = false;
    if (!liste.length) {
      setOzelCss("");
      setDurum({ hazir: true, derlenen: [], hatali: [], liste });
      return;
    }
    void (async () => {
      const { derlenen, hatali } = await ozelBloklariDerle(liste, Object.keys(blocks));
      const css = await ozelBlokCss(derlenen.map((b) => b.kaynak)).catch((err) => {
        console.warn("[ozel] Tailwind CSS üretilemedi", err);
        return "";
      });
      if (iptal) return;
      setOzelCss(css);
      setDurum({ hazir: true, derlenen, hatali: hatali.map((h) => h.ad), liste });
    })();
    return () => {
      iptal = true;
    };
  }, [liste, siteVar]);

  // Liste değişti ama yeni derleme henüz bitmedi: eski sonuçla tuval
  // kurulursa yeni bloğun tipi tanınmaz; bekleniyor.
  return { hazir: durum.hazir && durum.liste === liste, derlenen: durum.derlenen, hatali: durum.hatali };
}

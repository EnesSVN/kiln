import { useCallback, useEffect, useMemo, useState } from "react";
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
  /**
   * Güvenli açılışta çizilmeyen blokların adları (tuvalde yer tutucu).
   * Boş değilse `cizdir` onları yine de çizer.
   */
  askida: string[];
  cizdir: () => void;
};

const BOS: CustomBlock[] = [];
const BOS_DERLENEN: DerlenmisBlok[] = [];
const BOS_AD: string[] = [];

/**
 * Güvenli açılış. Kendi bloğunun kodu çizimde sonsuz döngüye girerse sekme
 * donuyor; hata sınırı bunu yakalayamaz (hata atılmıyor). Kayıt da o bloğu
 * taşıdığı için editör HER açılışta yeniden donuyordu.
 *
 * Tuval kendi bloklarıyla kurulmadan önce bir işaret yazılıyor; tuval birkaç
 * saniye ayakta kalınca (ya da sekme olağan biçimde kapanınca) siliniyor.
 * Açılışta işaret duruyorsa önceki açılış bitmemiş demektir: bloklar
 * çizilmiyor, kullanıcıya "yine de çiz" seçeneği sunuluyor.
 */
const isaretAnahtari = (siteId: string) => `kiln:ozel-cizim:${siteId}`;
export const ISARET_SURESI_MS = 4000;

function isaretOku(siteId: string): boolean {
  try {
    return localStorage.getItem(isaretAnahtari(siteId)) !== null;
  } catch {
    return false;
  }
}

function isaretYaz(siteId: string, var_: boolean) {
  try {
    if (var_) localStorage.setItem(isaretAnahtari(siteId), String(Date.now()));
    else localStorage.removeItem(isaretAnahtari(siteId));
  } catch {
    // Depo kapalıysa güvenli açılış da yok; editör eskisi gibi çalışır.
  }
}

/**
 * Sitenin kendi bloklarını derler (lib/ozel-blok.ts) ve tuvalin CSS'ini
 * kurar. Liste değişmedikçe (aynı dizi) yeniden derlemiyor; derleme sonucu
 * kaynağa göre önbellekte zaten.
 *
 * Kendi bloğu olmayan bir sitede TypeScript ve Tailwind hiç yüklenmez.
 */
export function useOzelBloklar(custom: CustomBlock[] | undefined, siteId: string | null): OzelDurum {
  const liste = custom ?? BOS;
  const [durum, setDurum] = useState<{
    hazir: boolean;
    derlenen: DerlenmisBlok[];
    hatali: string[];
    liste: CustomBlock[] | null;
  }>({
    hazir: false,
    derlenen: [],
    hatali: [],
    liste: null,
  });
  // Bu oturumda "yine de çiz" denen site; o site için işarete bakılmıyor.
  const [izinli, setIzinli] = useState<string | null>(null);
  // İşaret site açılışında BİR KEZ okunuyor: tuval kurulunca yeniden
  // yazıldığı için her render'da okumak kendi işaretimizi "önceki açılış
  // bitmedi" sanırdı.
  const [acilis, setAcilis] = useState<{ siteId: string; bitmemis: boolean } | null>(null);
  if (siteId && acilis?.siteId !== siteId) setAcilis({ siteId, bitmemis: isaretOku(siteId) });
  const guvenli = !!siteId && acilis?.siteId === siteId && acilis.bitmemis && izinli !== siteId;

  useEffect(() => {
    if (!siteId) return;
    let iptal = false;
    if (!liste.length) {
      setOzelCss("");
      setDurum({ hazir: true, derlenen: [], hatali: [], liste });
      return;
    }
    void (async () => {
      try {
        const { derlenen, hatali } = await ozelBloklariDerle(liste, Object.keys(blocks));
        const css = await ozelBlokCss(derlenen.map((b) => b.kaynak)).catch((err) => {
          console.warn("[ozel] Tailwind CSS üretilemedi", err);
          return "";
        });
        if (iptal) return;
        setOzelCss(css);
        setDurum({ hazir: true, derlenen, hatali: hatali.map((h) => h.ad), liste });
      } catch (err) {
        /*
          Beklenmeyen hata: tuval yine kuruluyor, kendi blokları derlenemeyen
          blok gibi yer tutucuyla duruyor. Önceden söz reddedilince "hazır"
          hiç gelmiyor, editör araç çubuğuyla birlikte "Yükleniyor"da kalıyordu.
        */
        console.warn("[ozel] kendi blokları derlenemedi", err);
        if (iptal) return;
        setOzelCss("");
        setDurum({ hazir: true, derlenen: [], hatali: liste.map((b) => b.name), liste });
      }
    })();
    return () => {
      iptal = true;
    };
  }, [liste, siteId]);

  // Liste değişti ama yeni derleme henüz bitmedi: eski sonuçla tuval
  // kurulursa yeni bloğun tipi tanınmaz; bekleniyor.
  const hazir = durum.hazir && durum.liste === liste;
  const ciziliyor = hazir && !guvenli && durum.derlenen.length > 0;

  // İşaret, tuval kendi bloklarıyla kurulmadan ÖNCE yazılmalı: çizim donarsa
  // sonraki hiçbir satır çalışmaz. Render içinde yazmak bir yan etki ama
  // aynı değeri tekrar yazmaktan öteye gitmiyor.
  if (ciziliyor && siteId) isaretYaz(siteId, true);

  useEffect(() => {
    if (!ciziliyor || !siteId) return;
    const temizle = () => isaretYaz(siteId, false);
    const zaman = setTimeout(temizle, ISARET_SURESI_MS);
    // Sekme olağan biçimde kapanırsa açılış "bitmemiş" sayılmasın.
    window.addEventListener("pagehide", temizle);
    return () => {
      clearTimeout(zaman);
      window.removeEventListener("pagehide", temizle);
      // Editörden çıkıldı ya da tuval yeniden kuruluyor: ikisi de donma değil.
      temizle();
    };
  }, [ciziliyor, siteId]);

  const cizdir = useCallback(() => {
    if (!siteId) return;
    isaretYaz(siteId, false);
    setIzinli(siteId);
  }, [siteId]);

  // Kimlikler sabit kalmalı: editör config'i bunlara bağlı, her yeni dizi
  // tuvali baştan kurardı.
  const askida = useMemo(
    () => (guvenli && durum.derlenen.length ? durum.derlenen.map((b) => b.ad) : BOS_AD),
    [guvenli, durum.derlenen],
  );
  return {
    hazir,
    derlenen: guvenli ? BOS_DERLENEN : durum.derlenen,
    hatali: durum.hatali,
    askida,
    cizdir,
  };
}

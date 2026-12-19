import { useCallback, useEffect, useMemo, useState } from "react";
import { blocks } from "@/blocks";
import { type CompiledBlock, customBlockCss, compileCustomBlocks } from "@/lib/custom-block";
import { setCustomCss } from "@/lib/custom-store";
import type { CustomBlock } from "@/lib/types";

export type CustomState = {
  /** Sitenin kendi blokları derlendi mi? Derlenene kadar tuval kurulmuyor. */
  ready: boolean;
  compiled: CompiledBlock[];
  /** Derlenemeyenlerin adları (tuvalde yer tutucu olarak duruyorlar). */
  failed: string[];
  /**
   * Güvenli açılışta çizilmeyen blokların adları (tuvalde yer tutucu).
   * Boş değilse `cizdir` onları yine de çizer.
   */
  suspended: string[];
  render: () => void;
};

const EMPTY: CustomBlock[] = [];
const EMPTY_COMPILED: CompiledBlock[] = [];
const EMPTY_NAMES: string[] = [];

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
const markerKey = (siteId: string) => `kiln:ozel-cizim:${siteId}`;
export const MARKER_TTL_MS = 4000;

function readMarker(siteId: string): boolean {
  try {
    return localStorage.getItem(markerKey(siteId)) !== null;
  } catch {
    return false;
  }
}

function writeMarker(siteId: string, present: boolean) {
  try {
    if (present) localStorage.setItem(markerKey(siteId), String(Date.now()));
    else localStorage.removeItem(markerKey(siteId));
  } catch {
    // Depo kapalıysa güvenli açılış da yok; editör eskisi gibi çalışır.
  }
}

/**
 * Sitenin kendi bloklarını derler (lib/custom-block.ts) ve tuvalin CSS'ini
 * kurar. Liste değişmedikçe (aynı dizi) yeniden derlemiyor; derleme sonucu
 * kaynağa göre önbellekte zaten.
 *
 * Kendi bloğu olmayan bir sitede TypeScript ve Tailwind hiç yüklenmez.
 */
export function useCustomBlocks(custom: CustomBlock[] | undefined, siteId: string | null): CustomState {
  const list = custom ?? EMPTY;
  const [status, setStatus] = useState<{
    ready: boolean;
    compiled: CompiledBlock[];
    failed: string[];
    list: CustomBlock[] | null;
  }>({
    ready: false,
    compiled: [],
    failed: [],
    list: null,
  });
  // Bu oturumda "yine de çiz" denen site; o site için işarete bakılmıyor.
  const [allowed, setAllowed] = useState<string | null>(null);
  // İşaret site açılışında BİR KEZ okunuyor: tuval kurulunca yeniden
  // yazıldığı için her render'da okumak kendi işaretimizi "önceki açılış
  // bitmedi" sanırdı.
  const [opening, setOpening] = useState<{ siteId: string; unfinished: boolean } | null>(null);
  if (siteId && opening?.siteId !== siteId) setOpening({ siteId, unfinished: readMarker(siteId) });
  const safe = !!siteId && opening?.siteId === siteId && opening.unfinished && allowed !== siteId;

  useEffect(() => {
    if (!siteId) return;
    let cancelled = false;
    if (!list.length) {
      setCustomCss("");
      setStatus({ ready: true, compiled: [], failed: [], list });
      return;
    }
    void (async () => {
      try {
        const { compiled, failed } = await compileCustomBlocks(list, Object.keys(blocks));
        const css = await customBlockCss(compiled.map((b) => b.sourceText)).catch((err) => {
          console.warn("[ozel] Tailwind CSS üretilemedi", err);
          return "";
        });
        if (cancelled) return;
        setCustomCss(css);
        setStatus({ ready: true, compiled, failed: failed.map((h) => h.name), list });
      } catch (err) {
        /*
          Beklenmeyen hata: tuval yine kuruluyor, kendi blokları derlenemeyen
          blok gibi yer tutucuyla duruyor. Önceden söz reddedilince "hazır"
          hiç gelmiyor, editör araç çubuğuyla birlikte "Yükleniyor"da kalıyordu.
        */
        console.warn("[ozel] kendi blokları derlenemedi", err);
        if (cancelled) return;
        setCustomCss("");
        setStatus({ ready: true, compiled: [], failed: list.map((b) => b.name), list });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [list, siteId]);

  // Liste değişti ama yeni derleme henüz bitmedi: eski sonuçla tuval
  // kurulursa yeni bloğun tipi tanınmaz; bekleniyor.
  const ready = status.ready && status.list === list;
  const isRendering = ready && !safe && status.compiled.length > 0;

  // İşaret, tuval kendi bloklarıyla kurulmadan ÖNCE yazılmalı: çizim donarsa
  // sonraki hiçbir satır çalışmaz. Render içinde yazmak bir yan etki ama
  // aynı değeri tekrar yazmaktan öteye gitmiyor.
  if (isRendering && siteId) writeMarker(siteId, true);

  useEffect(() => {
    if (!isRendering || !siteId) return;
    const clear = () => writeMarker(siteId, false);
    const time = setTimeout(clear, MARKER_TTL_MS);
    // Sekme olağan biçimde kapanırsa açılış "bitmemiş" sayılmasın.
    window.addEventListener("pagehide", clear);
    return () => {
      clearTimeout(time);
      window.removeEventListener("pagehide", clear);
      // Editörden çıkıldı ya da tuval yeniden kuruluyor: ikisi de donma değil.
      clear();
    };
  }, [isRendering, siteId]);

  const render = useCallback(() => {
    if (!siteId) return;
    writeMarker(siteId, false);
    setAllowed(siteId);
  }, [siteId]);

  // Kimlikler sabit kalmalı: editör config'i bunlara bağlı, her yeni dizi
  // tuvali baştan kurardı.
  const suspended = useMemo(
    () => (safe && status.compiled.length ? status.compiled.map((b) => b.name) : EMPTY_NAMES),
    [safe, status.compiled],
  );
  return {
    ready,
    compiled: safe ? EMPTY_COMPILED : status.compiled,
    failed: status.failed,
    suspended,
    render,
  };
}

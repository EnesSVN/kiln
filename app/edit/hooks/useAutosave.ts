import { useCallback, useEffect, useRef, useState } from "react";
import { type Lang, ui } from "@/lib/i18n";
import { SITES_STORAGE_KEY, arkaPlanKaydiniDinle, saveSite } from "@/lib/storage";
import type { Site } from "@/lib/types";
import type { KayitDurumu } from "../KayitGostergesi";
import { SAVE_DEBOUNCE_MS, type SetNotice } from "../edit-utils";

/**
 * Otomatik kayıt: gecikmeli yazma, çıkışta boşaltma, ⌘S, ikinci sekme
 * uyarısı ve görseller depoya yazılınca gelen arka plan kaydı.
 *
 * Güncel site `siteRef`te tutuluyor: her tuşa basışta setState yaparsak
 * Puck'ı kendi durumuyla yarıştırırız. Sayfa ve öteki kancalar aynı ref'i
 * okuyup yazıyor.
 */
export function useAutosave(lang: Lang, setNotice: SetNotice) {
  const siteRef = useRef<Site | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** "temiz" = her şey kaydedildi · "kirli" = bekleyen değişiklik var */
  const [kayitDurumu, setKayitDurumu] = useState<KayitDurumu>("temiz");
  const [sonKayit, setSonKayit] = useState<string | null>(null);
  const [ikinciSekme, setIkinciSekme] = useState(false);
  /** Son kayıt hatası şeridi bizim mi — arka plan kaydı başarınca kaldırmak için. */
  const hataSeridi = useRef(false);
  /**
   * Diske yazılmamış değişiklik var mı. Zamanlayıcıdan ayrı tutuluyor:
   * kayıt kotaya takılınca zamanlayıcı zaten sıfırlanmış oluyor ama
   * değişiklik hâlâ yazılmamış. Eskiden flush yalnızca zamanlayıcıya
   * baktığı için o durumda ⌘S, çıkış kaydı ve site değiştirme hiçbir
   * şey yazmıyordu.
   */
  const bekleyen = useRef(false);

  const kaydedildi = useCallback(() => {
    setKayitDurumu("temiz");
    setSonKayit(
      new Date().toLocaleTimeString(lang === "tr" ? "tr-TR" : "en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    );
  }, [lang]);

  /**
   * Kaydet + başarısızlığı göster.
   *
   * saveSite sessizce yutuyordu: kota dolduğunda kullanıcı yazmaya devam
   * ediyor, hiçbir şey kaydedilmiyordu. Görsel yükleme geldiğinden beri
   * kotayı doldurmak çok daha kolay.
   */
  const kaydet = useCallback(
    (s: Site) => {
      // Bekleyen gecikmeli kayıt artık eski: bu kayıt ondan yeni. Durdurulmazsa
      // yarım saniye sonra eski siteyi yazıp bunu siliyordu (blok ekleyip
      // hemen sayfa eklenince yeni sayfa kayboluyordu).
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      setKayitDurumu("yaziliyor");
      const sonuc = saveSite(s);
      if (!sonuc.ok) {
        bekleyen.current = true;
        setKayitDurumu("hata");
        hataSeridi.current = true;
        setNotice({
          kind: "error",
          title: ui(lang, "saveErrorTitle"),
          detail: ui(lang, sonuc.hata.anahtar, "veri" in sonuc.hata ? sonuc.hata.veri : undefined),
        });
        return false;
      }
      bekleyen.current = false;
      kaydedildi();
      return true;
    },
    [kaydedildi, lang, setNotice],
  );

  /**
   * Görsel IndexedDB'ye yazılınca kayıt kısalıp yeniden yazılıyor
   * (lib/storage.ts). İlk kayıt kotaya takıldıysa bu ikinci kayıt genelde
   * geçiyor: hata şeridini kaldır, göstergeyi düzelt.
   */
  useEffect(
    () =>
      arkaPlanKaydiniDinle((id, sonuc) => {
        if (id !== siteRef.current?.id) return;
        if (sonuc.ok) {
          if (hataSeridi.current) {
            hataSeridi.current = false;
            setNotice(null);
          }
          // Arka plan kaydı en son verilen sürümü yazıyor: daha yeni bir
          // değişiklik beklemiyorsa her şey diskte.
          if (!timer.current) {
            bekleyen.current = false;
            kaydedildi();
          }
        }
      }),
    [kaydedildi, setNotice],
  );

  /**
   * Bekleyen kaydı diske yaz.
   *
   * React'in unmount temizliği SEKME KAPANIRKEN ÇALIŞMAZ; tek başına
   * bırakıldığında 500 ms'lik debounce penceresindeki her şey kayboluyordu.
   * beforeunload + visibilitychange ikilisi gerçek çıkışı yakalıyor
   * (mobil tarayıcılarda beforeunload hiç tetiklenmeyebiliyor, sekme
   * gizlenmesi orada tek güvenilir sinyal).
   *
   * Yazılacak bir şey yoksa ya da yazıldıysa true, kayıt başarısızsa false.
   */
  const flush = useCallback((): boolean => {
    if (!bekleyen.current || !siteRef.current) return true;
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    return kaydet(siteRef.current);
  }, [kaydet]);

  useEffect(() => {
    const gizlendi = () => {
      if (document.visibilityState === "hidden") flush();
    };
    const cikis = () => void flush();
    window.addEventListener("beforeunload", cikis);
    document.addEventListener("visibilitychange", gizlendi);
    return () => {
      window.removeEventListener("beforeunload", cikis);
      document.removeEventListener("visibilitychange", gizlendi);
      flush();
    };
  }, [flush]);

  /** ⌘S / Ctrl+S — tarayıcının "sayfayı kaydet" penceresi yerine bizim kaydımız. */
  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        flush();
      }
    };
    window.addEventListener("keydown", tus);
    return () => window.removeEventListener("keydown", tus);
  }, [flush]);

  /**
   * İkinci sekme. İki /edit aynı tarayıcı deposuna yazıyor ve en son
   * kaydeden kazanıyor — sessiz veri kaybı. storage olayı YALNIZCA diğer
   * sekmelerden tetiklenir, kendi yazdığımızda gelmez.
   */
  useEffect(() => {
    const baska = (e: StorageEvent) => {
      if (e.key === SITES_STORAGE_KEY) setIkinciSekme(true);
    };
    window.addEventListener("storage", baska);
    return () => window.removeEventListener("storage", baska);
  }, []);

  const scheduleSave = useCallback(
    (next: Site) => {
      siteRef.current = next;
      bekleyen.current = true;
      setKayitDurumu("kirli");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        timer.current = null;
        kaydet(next);
      }, SAVE_DEBOUNCE_MS);
    },
    [kaydet],
  );

  return {
    siteRef,
    kaydet,
    flush,
    scheduleSave,
    kayitDurumu,
    setKayitDurumu,
    sonKayit,
    ikinciSekme,
    kapatIkinciSekme: () => setIkinciSekme(false),
  };
}

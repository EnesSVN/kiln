import { useCallback, useEffect, useRef, useState } from "react";
import { type Lang, ui } from "@/lib/i18n";
import { SITES_STORAGE_KEY, arkaPlanKaydiniDinle, saveSite, siteDegistiMi } from "@/lib/storage";
import type { Site } from "@/lib/types";
import type { KayitDurumu } from "../KayitGostergesi";
import { type NoticeState, SAVE_DEBOUNCE_MS, type SetNotice } from "../edit-utils";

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
  /**
   * Gösterdiğimiz kayıt hatası şeridi. Kayıt sonra başarınca YALNIZCA bu
   * şerit kaldırılıyor: bayrak tutuluyordu ve arka plan kaydı o arada
   * gelmiş ilgisiz bir iletiyi (kurtarma şeridi dahil) siliyordu.
   */
  const hataSeridi = useRef<NoticeState>(null);
  const hataSeridiniKaldir = useCallback(() => {
    const serit = hataSeridi.current;
    if (!serit) return;
    hataSeridi.current = null;
    setNotice((onceki) => (onceki === serit ? null : onceki));
  }, [setNotice]);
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
      const sonuc = saveSite(s);
      if (!sonuc.ok) {
        bekleyen.current = true;
        setKayitDurumu("hata");
        const serit: NoticeState = {
          kind: "error",
          title: ui(lang, "saveErrorTitle"),
          detail: ui(lang, sonuc.hata.anahtar, "veri" in sonuc.hata ? sonuc.hata.veri : undefined),
          // Hemen ardından gelen "Yüklendi" gibi bir bilgi iletisi bunu ezmesin.
          kalici: true,
        };
        hataSeridi.current = serit;
        setNotice(serit);
        return false;
      }
      bekleyen.current = false;
      // Önceki kayıt hatası artık geçersiz (ör. ⌘S ile yeniden denendi).
      hataSeridiniKaldir();
      kaydedildi();
      return true;
    },
    [hataSeridiniKaldir, kaydedildi, lang, setNotice],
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
          hataSeridiniKaldir();
          // Arka plan kaydı en son verilen sürümü yazıyor: daha yeni bir
          // değişiklik beklemiyorsa her şey diskte.
          if (!timer.current) {
            bekleyen.current = false;
            kaydedildi();
          }
        }
      }),
    [hataSeridiniKaldir, kaydedildi],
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

  /**
   * Bekleyen kaydı YAZMADAN bırak. Açık site silinirken: bekleyen
   * zamanlayıcı yarım saniye sonra silinen siteyi yeniden yazıyor, site
   * listede geri çıkıyordu.
   */
  const iptal = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    bekleyen.current = false;
  }, []);

  /** ⌘S / Ctrl+S — tarayıcının "sayfayı kaydet" penceresi yerine bizim kaydımız. */
  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        flush();
      }
    };
    window.addEventListener("keydown", tus);

    /*
      Tuval bir iframe: içinde yazarken basılan ⌘S üst pencereye hiç
      ulaşmıyor, tarayıcının "sayfayı kaydet" penceresi açılıyordu. Her
      tuval iframe'ine (yeniden yüklense de) aynı dinleyici takılıyor.
    */
    const takili = new Set<Window>();
    const tak = (f: HTMLIFrameElement) => {
      const w = f.contentWindow;
      if (!w || takili.has(w)) return;
      try {
        w.addEventListener("keydown", tus);
        takili.add(w);
      } catch {
        // Başka kökenden bir iframe: dokunulmuyor.
      }
    };
    const izlenen = new WeakSet<HTMLIFrameElement>();
    const tara = () =>
      document.querySelectorAll("iframe").forEach((f) => {
        tak(f);
        if (izlenen.has(f)) return;
        izlenen.add(f);
        f.addEventListener("load", () => tak(f));
      });
    tara();
    const gozcu = new MutationObserver(tara);
    gozcu.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.removeEventListener("keydown", tus);
      gozcu.disconnect();
      takili.forEach((w) => {
        try {
          w.removeEventListener("keydown", tus);
        } catch {
          // Pencere kapanmış olabilir.
        }
      });
    };
  }, [flush]);

  /**
   * İkinci sekme. İki /edit aynı tarayıcı deposuna yazıyor ve en son
   * kaydeden kazanıyor — sessiz veri kaybı. storage olayı YALNIZCA diğer
   * sekmelerden tetiklenir, kendi yazdığımızda gelmez.
   */
  useEffect(() => {
    const baska = (e: StorageEvent) => {
      if (e.key !== SITES_STORAGE_KEY) return;
      // Öbür sekme başka bir siteyi düzenliyorsa çakışma yok: her kayıt
      // depoyu yeniden okuyup yalnızca kendi sitesini yazıyor.
      const id = siteRef.current?.id;
      if (!id || siteDegistiMi(id, e.oldValue, e.newValue)) setIkinciSekme(true);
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
    iptal,
    scheduleSave,
    kayitDurumu,
    setKayitDurumu,
    sonKayit,
    ikinciSekme,
    kapatIkinciSekme: () => setIkinciSekme(false),
  };
}

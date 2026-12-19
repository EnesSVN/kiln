import { useCallback, useEffect, useRef, useState } from "react";
import { type Lang, ui } from "@/lib/i18n";
import { SITES_STORAGE_KEY, onBackgroundSave, saveSite, siteChanged } from "@/lib/storage";
import type { Site } from "@/lib/types";
import type { SaveStatus } from "../KayitGostergesi";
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
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("clean");
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const [secondTab, setSecondTab] = useState(false);
  /**
   * Gösterdiğimiz kayıt hatası şeridi. Kayıt sonra başarınca YALNIZCA bu
   * şerit kaldırılıyor: bayrak tutuluyordu ve arka plan kaydı o arada
   * gelmiş ilgisiz bir iletiyi (kurtarma şeridi dahil) siliyordu.
   */
  const errorBanner = useRef<NoticeState>(null);
  const removeErrorBanner = useCallback(() => {
    const banner = errorBanner.current;
    if (!banner) return;
    errorBanner.current = null;
    setNotice((prev) => (prev === banner ? null : prev));
  }, [setNotice]);
  /**
   * Diske yazılmamış değişiklik var mı. Zamanlayıcıdan ayrı tutuluyor:
   * kayıt kotaya takılınca zamanlayıcı zaten sıfırlanmış oluyor ama
   * değişiklik hâlâ yazılmamış. Eskiden flush yalnızca zamanlayıcıya
   * baktığı için o durumda ⌘S, çıkış kaydı ve site değiştirme hiçbir
   * şey yazmıyordu.
   */
  const pending = useRef(false);

  const markSaved = useCallback(() => {
    setSaveStatus("clean");
    setLastSaved(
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
  const save = useCallback(
    (s: Site) => {
      // Bekleyen gecikmeli kayıt artık eski: bu kayıt ondan yeni. Durdurulmazsa
      // yarım saniye sonra eski siteyi yazıp bunu siliyordu (blok ekleyip
      // hemen sayfa eklenince yeni sayfa kayboluyordu).
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      const result = saveSite(s);
      if (!result.ok) {
        pending.current = true;
        setSaveStatus("error");
        const banner: NoticeState = {
          kind: "error",
          title: ui(lang, "saveErrorTitle"),
          detail: ui(lang, result.error.key, "data" in result.error ? result.error.data : undefined),
          // Hemen ardından gelen "Yüklendi" gibi bir bilgi iletisi bunu ezmesin.
          persistent: true,
        };
        errorBanner.current = banner;
        setNotice(banner);
        return false;
      }
      pending.current = false;
      // Önceki kayıt hatası artık geçersiz (ör. ⌘S ile yeniden denendi).
      removeErrorBanner();
      markSaved();
      return true;
    },
    [removeErrorBanner, markSaved, lang, setNotice],
  );

  /**
   * Görsel IndexedDB'ye yazılınca kayıt kısalıp yeniden yazılıyor
   * (lib/storage.ts). İlk kayıt kotaya takıldıysa bu ikinci kayıt genelde
   * geçiyor: hata şeridini kaldır, göstergeyi düzelt.
   */
  useEffect(
    () =>
      onBackgroundSave((id, result) => {
        if (id !== siteRef.current?.id) return;
        if (result.ok) {
          removeErrorBanner();
          // Arka plan kaydı en son verilen sürümü yazıyor: daha yeni bir
          // değişiklik beklemiyorsa her şey diskte.
          if (!timer.current) {
            pending.current = false;
            markSaved();
          }
        }
      }),
    [removeErrorBanner, markSaved],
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
    if (!pending.current || !siteRef.current) return true;
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    return save(siteRef.current);
  }, [save]);

  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === "hidden") flush();
    };
    const onLeave = () => void flush();
    window.addEventListener("beforeunload", onLeave);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.removeEventListener("beforeunload", onLeave);
      document.removeEventListener("visibilitychange", onHidden);
      flush();
    };
  }, [flush]);

  /**
   * Bekleyen kaydı YAZMADAN bırak. Açık site silinirken: bekleyen
   * zamanlayıcı yarım saniye sonra silinen siteyi yeniden yazıyor, site
   * listede geri çıkıyordu.
   */
  const cancelled = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    pending.current = false;
  }, []);

  /** ⌘S / Ctrl+S — tarayıcının "sayfayı kaydet" penceresi yerine bizim kaydımız. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        flush();
      }
    };
    window.addEventListener("keydown", onKey);

    /*
      Tuval bir iframe: içinde yazarken basılan ⌘S üst pencereye hiç
      ulaşmıyor, tarayıcının "sayfayı kaydet" penceresi açılıyordu. Her
      tuval iframe'ine (yeniden yüklense de) aynı dinleyici takılıyor.
    */
    const attached = new Set<Window>();
    const attach = (f: HTMLIFrameElement) => {
      const w = f.contentWindow;
      if (!w || attached.has(w)) return;
      try {
        w.addEventListener("keydown", onKey);
        attached.add(w);
      } catch {
        // Başka kökenden bir iframe: dokunulmuyor.
      }
    };
    const watched = new WeakSet<HTMLIFrameElement>();
    const tara = () =>
      document.querySelectorAll("iframe").forEach((f) => {
        attach(f);
        if (watched.has(f)) return;
        watched.add(f);
        f.addEventListener("load", () => attach(f));
      });
    tara();
    const observer = new MutationObserver(tara);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.removeEventListener("keydown", onKey);
      observer.disconnect();
      attached.forEach((w) => {
        try {
          w.removeEventListener("keydown", onKey);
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
    const other = (e: StorageEvent) => {
      if (e.key !== SITES_STORAGE_KEY) return;
      // Öbür sekme başka bir siteyi düzenliyorsa çakışma yok: her kayıt
      // depoyu yeniden okuyup yalnızca kendi sitesini yazıyor.
      const id = siteRef.current?.id;
      if (!id || siteChanged(id, e.oldValue, e.newValue)) setSecondTab(true);
    };
    window.addEventListener("storage", other);
    return () => window.removeEventListener("storage", other);
  }, []);

  const scheduleSave = useCallback(
    (next: Site) => {
      siteRef.current = next;
      pending.current = true;
      setSaveStatus("dirty");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        timer.current = null;
        save(next);
      }, SAVE_DEBOUNCE_MS);
    },
    [save],
  );

  return {
    siteRef,
    save,
    flush,
    cancelled,
    scheduleSave,
    saveStatus,
    setSaveStatus,
    lastSaved,
    secondTab,
    dismissSecondTab: () => setSecondTab(false),
  };
}

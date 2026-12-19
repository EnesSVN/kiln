import type { Data } from "@puckeditor/core";
import { type MutableRefObject, useCallback, useEffect, useRef, useState } from "react";
import { setDemoLoader } from "@/lib/demo-store";
import { type Lang, ui } from "@/lib/i18n";
import { RestoreError } from "@/lib/import-core";
import { siteFromFile } from "@/lib/import-site";
import { getLang } from "@/lib/lang-store";
import { lockedIds, setLocked, useLockedIds } from "@/lib/lock-store";
import {
  HOME_PAGE,
  type PageChange,
  type NewPage,
  createTranslation,
  langHomePage,
  addSecondLang,
  removeSecondLang,
  isInSecondLang,
  secondLang,
  addPage,
  updatePage,
  deletePage,
  movePage,
  allNodes,
} from "@/lib/pages";
import { setPages } from "@/lib/pages-store";
import { deleteCustomBlock, writeCustomBlock } from "@/lib/custom-block-core.mjs";
import { TITLE_LIMIT, truncateText, parseSite } from "@/lib/schema";
import { type Repair, repairSite } from "@/lib/site-repair";
import {
  type CorruptRecord,
  corruptRecord,
  imageMaintenance,
  loadImages,
  deleteSite,
  listSites,
  loadSite,
  openSite,
  type VersionSummary,
  takeVersion,
  deleteVersion,
  versionSite,
  listVersions,
} from "@/lib/storage";
import { setThemeTokens } from "@/lib/theme-store";
import type { Meta, Page, Site, Tokens } from "@/lib/types";
import { puckDataToSite } from "@/puck/adapter";
import { languageSwitchConfig } from "@/puck/language-switch.config";
import { versionTime } from "../HistoryPanel";
import { DEMOS, type SetNotice, emptySite, errorMessage } from "../edit-utils";
import { newId } from "@/lib/id";

/** Tuval değişikliğinden sonra gözlemcilerin güncel siteyi görme gecikmesi. */
export const UPDATE_DELAY_MS = 300;

type AutosaveApi = {
  siteRef: MutableRefObject<Site | null>;
  save: (s: Site) => boolean;
  /** Bekleyen kaydı yazar; yazılamadıysa false. */
  flush: () => boolean;
  /** Bekleyen kaydı yazmadan bırakır. */
  cancelled: () => void;
  scheduleSave: (s: Site) => void;
  setSaveStatus: (d: "clean") => void;
};

/**
 * Sitenin kendisiyle ilgili her şey: açılışta yükleme, Puck'tan gelen
 * değişiklik, tema ve site bilgisi, site açma/yeni/yeniden adlandırma,
 * sıfırlama, demo ve dosyadan yükleme, sayfa ekleme/silme/seçme.
 *
 * Puck bir seferde TEK sayfayı düzenliyor (aktifSlug). Sayfa değişince
 * tuval o sayfanın bloklarıyla yeniden kuruluyor (reloadKey).
 */
export function useSiteActions({
  lang,
  setNotice,
  record,
  download,
}: {
  lang: Lang;
  setNotice: SetNotice;
  record: AutosaveApi;
  download: (blob: Blob, name: string) => void;
}) {
  const { siteRef, save, flush, cancelled, scheduleSave, setSaveStatus } = record;
  const [site, setSiteState] = useState<Site | null>(null);
  /**
   * Tuvaldeki düzenlemeler dahil GÜNCEL site, gözlemciler için (ölü bağlantı
   * uyarısı, kendi blok kullanım sayısı).
   *
   * `site` Puck'ı kuran veri: tuvaldeki her değişiklikte güncellenmiyor,
   * yoksa Puck kendi durumuyla yarışırdı. Gözlemciler ona baktığı için
   * bayat kalıyordu: az önce eklenen kendi bloğu "hiçbir sayfada yok"
   * görünüyor, ölü bağlantı uyarısı düzeltilmiş bağlantıyı hâlâ sayıyordu.
   * Bu kopya tuval değişikliklerinden kısa bir gecikmeyle güncelleniyor.
   */
  const [currentSite, setCurrentSite] = useState<Site | null>(null);
  const updateTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setSite = useCallback((s: Site) => {
    if (updateTimer.current) clearTimeout(updateTimer.current);
    updateTimer.current = null;
    setSiteState(s);
    setCurrentSite(s);
  }, []);
  useEffect(() => () => {
    if (updateTimer.current) clearTimeout(updateTimer.current);
  }, []);
  // İçe aktarmada Puck'ı yeni veriyle yeniden kurmak için.
  const [reloadKey, setReloadKey] = useState(0);
  const [activeSlug, setActiveSlug] = useState(HOME_PAGE);
  const lockedList = useLockedIds();

  /** Boş bir sitenin tek sayfası: boş ana sayfa. */
  const emptyPages = useCallback(
    (): Page[] => [{ slug: HOME_PAGE, title: ui(lang, "pageHome"), nodes: [] }],
    [lang],
  );

  /**
   * Site değişti, tuval yeniden kurulsun. Sayfa işlemlerinin ortak sonu:
   * ref, durum, açık sayfa, bağlantı alanının sayfa listesi ve hemen kayıt
   * (sayfa eklemek ya da silmek beklemeye bırakılacak bir değişiklik değil).
   */
  const apply = useCallback(
    (s: Site, slug: string) => {
      siteRef.current = s;
      setSite(s);
      setActiveSlug(slug);
      setPages(s, slug);
      setReloadKey((k) => k + 1);
      save(s);
    },
    [save, siteRef],
  );

  /**
   * Blok verisi onarıldı (lib/block-repair.ts): kayda geçir ki önizleme ve
   * indirilen proje de onarılmış veriyi görsün. Tuval yeniden kurulmuyor;
   * zaten onarılmış veriyle çiziliyor.
   */
  const saveRepair = useCallback(
    (s: Site) => {
      siteRef.current = s;
      setSite(s);
      save(s);
    },
    [save, siteRef],
  );

  /** Siteyi editöre koyar: ref, tema, kilitler, tuval. */
  const place = useCallback(
    (s: Site) => {
      siteRef.current = s;
      // Panellerin AYRI meta/tokens kopyası YOK. Vardı ve şu hatayı üretiyordu:
      // "Sıfırdan başla" site nesnesini temizliyor ama panelin kopyasına
      // dokunmuyordu; kullanıcı başlığı değiştirince panel eski müşterinin
      // işletme adını, telefonunu, adresini ve koordinatını geri yazıyordu.
      setThemeTokens(s.tokens);
      setLocked(s.locked);
      setSite(s);
      // Başka bir site her zaman ana sayfasından açılır.
      setActiveSlug(HOME_PAGE);
      setPages(s, HOME_PAGE);
      setReloadKey((k) => k + 1);
    },
    [siteRef],
  );

  /** Kayıttaki görsel bulunamadıysa söyle (site verisi temizlenmiş olabilir). */
  const missingImageWarning = useCallback(
    (missing: number) => {
      if (!missing) return;
      setNotice({
        kind: "error",
        title: ui(lang, "imagesMissingTitle", { count: missing }),
        detail: ui(lang, "imagesMissingBody"),
      });
    },
    [lang, setNotice],
  );

  /**
   * Başka siteye geçmeden önce bekleyen kayıt diske yazılır. Yazılamazsa
   * (kota dolu) geçiş sessizce son değişiklikleri atmasın: kullanıcıya
   * sorulur, "hayır" derse açık site olduğu gibi kalır.
   */
  const saveBeforeLeave = useCallback(
    () => flush() || window.confirm(ui(lang, "unsavedLeaveConfirm")),
    [flush, lang],
  );

  /** Onarım listesi, şeritte gösterilecek kadar kısa. */
  const repairSummary = useCallback(
    (repairs: Repair[]) => {
      const key = {
        fallback: "repairDefault",
        path: "repairSlug",
        deleted: "repairDeleted",
        removed: "repairRemoved",
      } as const;
      const lines = repairs.map((o) => ui(lang, key[o.transaction], { path: o.path }));
      return lines.length > 6 ? [...lines.slice(0, 6), "…"].join(" · ") : lines.join(" · ");
    },
    [lang],
  );

  /**
   * Okunamayan kayıt şeridi: açılışta da, menüden açılan bozuk sitede de
   * aynı. Bozuk site "Onar ve aç" ile onarılıp aynı kimlikle kaydediliyor;
   * okunamayan depo yalnızca olduğu gibi indirilebiliyor.
   */
  const showCorruptBanner = useCallback(
    (corrupt: CorruptRecord) => {
      const downloadAction = {
        label: ui(lang, "brokenRecordDownload"),
        onClick: () =>
          download(
            new Blob(
              [typeof corrupt.raw === "string" && corrupt.kind === "store" ? corrupt.raw : JSON.stringify(corrupt.raw, null, 2)],
              { type: "application/json" },
            ),
            "kiln-recovery.json",
          ),
      };
      if (corrupt.kind === "store") {
        setNotice({
          kind: "error",
          title: ui(lang, "brokenRecordTitle"),
          detail: ui(lang, "brokenStoreBody"),
          action: downloadAction,
        });
        return;
      }
      const repair = async () => {
        const repairedSite = repairSite(corrupt.raw);
        if (!repairedSite) {
          setNotice({ kind: "error", title: ui(lang, "repairFailed"), action: downloadAction });
          return;
        }
        if (!saveBeforeLeave()) return;
        const repaired: Site = { ...repairedSite.site, id: corrupt.id ?? repairedSite.site.id };
        const { site: resolved, missing } = await loadImages(repaired);
        place(resolved);
        save(resolved);
        setNotice({
          kind: "info",
          title: ui(lang, "repairedTitle"),
          detail: repairSummary(repairedSite.repairs),
        });
        missingImageWarning(missing);
      };
      setNotice({
        kind: "error",
        title: ui(lang, "brokenRecordTitle"),
        detail: corrupt.issues.join(" · "),
        action: { label: ui(lang, "brokenRecordRepair"), onClick: () => void repair() },
        actions: [downloadAction],
      });
    },
    [missingImageWarning, saveBeforeLeave, download, save, lang, repairSummary, setNotice, place],
  );

  useEffect(() => {
    // localStorage sadece istemcide var; ilk render'dan sonra okunmalı.
    let cancelled = false;
    const saved = loadSite();
    /*
      Şemadan geçmeyen kayıt SESSİZ DÜŞMEZ.

      Düşüyordu: 60 karakteri aşan bir başlık siteyi okunamaz yapıyor,
      editör demoyu açıyor, kullanıcı sayfasını kaybettiğini sanıyordu —
      oysa bayt hâlâ depodaydı. Şerit hem neyin bozuk olduğunu söylüyor
      hem de ham kaydı JSON olarak indirtiyor; kurtarmanın tek yolu bu.
    */
    const corrupt = corruptRecord();
    if (corrupt) showCorruptBanner(corrupt);

    void (async () => {
      // Kayıtta görseller IndexedDB başvurusu olarak duruyor; tuvale
      // konmadan önce geri getiriliyor (lib/image-store.ts).
      const { site: initial, missing } = saved
        ? await loadImages(saved)
        : { site: emptySite(getLang()), missing: 0 };
      if (cancelled) return;
      siteRef.current = initial;
      setThemeTokens(initial.tokens);
      setLocked(initial.locked);
      setSite(initial);
      setPages(initial, HOME_PAGE);
      missingImageWarning(missing);
      // Eski kayıtlardaki gömülü görselleri depoya taşı, kullanılmayanları sil.
      void imageMaintenance();
    })();

    return () => {
      cancelled = true;
    };
    // Yalnızca açılışta: dil değişince site yeniden yüklenmemeli.
  }, []);

  /**
   * Puck'tan gelen değişiklik. Sayfa, Puck'ı kuran render'dan geliyor
   * (page.tsx): sayfa değiştirilirken eski tuvalden geç gelen bir değişiklik
   * yeni sayfanın üstüne yazılmasın.
   */
  const handleChange = useCallback(
    (data: Data, slug: string) => {
      const base = siteRef.current;
      if (!base) return;
      const next = puckDataToSite(data, base, slug);
      // Kilit listesi editör durumu; site nesnesine burada yazılıyor ki
      // tarayıcı deposuna gitsin. Export sırasında yeniden siliniyor.
      const locks = lockedIds();
      next.locked = locks.length ? locks : undefined;
      scheduleSave(next);
      // Bu sayfada yeni bir bölüm kimliği verildiyse bağlantı alanları görsün.
      setPages(next, slug);
      if (updateTimer.current) clearTimeout(updateTimer.current);
      updateTimer.current = setTimeout(() => {
        updateTimer.current = null;
        setCurrentSite(siteRef.current);
      }, UPDATE_DELAY_MS);
    },
    [scheduleSave, siteRef],
  );

  /** Tema değişimi: tuval anında, kayıt gecikmeli. İçeriğe DOKUNULMAZ. */
  const handleTokens = useCallback(
    (next: Tokens) => {
      const base = siteRef.current;
      if (!base) return;
      setThemeTokens(next);
      const current = { ...base, tokens: next };
      setSite(current);
      scheduleSave(current);
    },
    [scheduleSave, siteRef],
  );

  const handleMeta = useCallback(
    (next: Meta) => {
      const base = siteRef.current;
      if (!base) return;
      const current = { ...base, meta: next };
      setSite(current);
      scheduleSave(current);
    },
    [scheduleSave, siteRef],
  );

  // Kilit değişimi Puck'ın onChange'ini tetiklemiyor; ayrıca kaydediyoruz.
  useEffect(() => {
    const s = siteRef.current;
    if (!s) return;
    const updated = lockedList.length ? lockedList : undefined;
    if (JSON.stringify(s.locked ?? null) === JSON.stringify(updated ?? null)) return;
    scheduleSave({ ...s, locked: updated });
  }, [lockedList, scheduleSave, siteRef]);

  /** Sıfırdan başla — onay ister (E2). */
  const reset = useCallback(() => {
    const base = siteRef.current;
    if (!base) return;
    // Sıfırlanan site arayüzün dilini alıyor (yeni müşteri, yeni site gibi).
    // Dil değişecekse onay metni bunu da söylüyor: bilerek İngilizce kurulan
    // site Türkçe arayüzde sessizce Türkçeye dönmesin.
    const langChanges = base.meta.lang !== lang;
    const confirmText = langChanges
      ? `${ui(lang, "startOverConfirm")}\n\n${ui(lang, "startOverLang")}`
      : ui(lang, "startOverConfirm");
    if (!window.confirm(confirmText)) return;
    // Silinen her şey geçmişte kalsın: son otomatik sürüm on dakikadan yeni olabilir.
    if (flush()) takeVersion(base.id, "reset");

    /**
     * Sayfa bilgileri de temizleniyor.
     *
     * Önce yalnızca bloklar siliniyordu: yeni müşteri için açılan sayfa
     * eski müşterinin başlığını, telefonunu, adresini ve JSON-LD
     * koordinatını taşımaya devam ediyordu. Tema bilerek KALIYOR —
     * kullanıcı renk/font seçimini yeniden yapmak istemiyor.
     */
    const empty: Site = {
      ...base,
      meta: {
        ...base.meta,
        title: ui(lang, "siteNewTitle"),
        description: "",
        lang,
        ogImage: undefined,
        business: undefined,
      },
      pages: emptyPages(),
      locked: undefined,
      // Kendi blokları da gidiyor: onay metni "her sayfa ve blok silinir"
      // diyordu ama kod blokları kalıyordu.
      custom: undefined,
    };
    setLocked(undefined);
    apply(empty, HOME_PAGE);
    setNotice({
      kind: "info",
      title: ui(lang, "clearedTitle"),
      detail: ui(lang, "clearedBody"),
    });
  }, [emptyPages, flush, lang, setNotice, siteRef, apply]);

  /** Kayıtlı bir siteyi aç. Bekleyen kayıt önce diske yazılır. */
  const openSiteById = useCallback(
    async (id: string) => {
      if (!saveBeforeLeave()) return;
      const opened = openSite(id);
      if (!opened) {
        // Bozuk site menüden açılınca da açılıştaki şerit: neyin bozuk
        // olduğu, onarma ve indirme. Bozuk değilse site artık yok (başka
        // sekmede silinmiş); "JSON şemaya uymuyor" deniyordu.
        const corrupt = corruptRecord();
        if (corrupt) showCorruptBanner(corrupt);
        else setNotice({ kind: "error", title: ui(lang, "siteGone"), detail: ui(lang, "siteGoneBody") });
        return;
      }
      const { site: resolved, missing } = await loadImages(opened);
      place(resolved);
      setSaveStatus("clean");
      missingImageWarning(missing);
    },
    [showCorruptBanner, missingImageWarning, saveBeforeLeave, lang, setSaveStatus, setNotice, place],
  );

  /** Boş bir site — mevcut temayı devralır, kendi kimliğini alır. */
  const newSite = useCallback(() => {
    if (!saveBeforeLeave()) return;
    const base = siteRef.current;
    if (!base) return;
    const updated: Site = {
      ...base,
      id: newId(),
      /*
        Dil ARAYÜZ dilinden geliyor, devralınmıyor.

        Devralınıyordu: İngilizce arayüzde açılan her yeni site, tohum
        demo Türkçe olduğu için lang="tr" doğuyordu — çıktıda Türkçe
        <html lang>, Türkçe aria etiketleri, Türkçe yer tutucu.
      */
      meta: {
        ...base.meta,
        title: ui(lang, "siteNewTitle"),
        description: "",
        lang,
        ogImage: undefined,
        business: undefined,
      },
      pages: emptyPages(),
      locked: undefined,
      // Tema devralınıyor, önceki müşterinin kod blokları devralınmıyor.
      custom: undefined,
    };
    // Kilit listesi ayrı bir depoda: temizlenmezse eski sitenin kimlikleri
    // ilk değişiklikle yeni sitenin kaydına yazılıyordu.
    setLocked(undefined);
    apply(updated, HOME_PAGE);
  }, [emptyPages, saveBeforeLeave, lang, siteRef, apply]);

  /**
   * Siteyi sil. Açık siteyse bekleyen kaydı ATILIYOR (yazılsa silinen site
   * geri dirilirdi) ve kalan ilk siteye ya da yeni boş siteye geçiliyor.
   * Silinemezse site yerinde kalıyor ve kullanıcıya söyleniyor; eskiden
   * silinmiş sayılıp başka siteye geçiliyordu.
   */
  const removeSite = useCallback(
    (id: string): boolean => {
      const open = siteRef.current?.id === id;
      if (open) cancelled();
      const result = deleteSite(id);
      if (!result.ok) {
        setNotice({ kind: "error", title: ui(lang, result.error.key) });
        return false;
      }
      if (open) {
        const remaining = listSites();
        if (remaining.length) void openSiteById(remaining[0].id);
        else newSite();
      }
      return true;
    },
    [cancelled, lang, setNotice, openSiteById, siteRef, newSite],
  );

  const rename = useCallback(
    (raw: string) => {
      const base = siteRef.current;
      // Ad tarayıcının prompt'undan geliyor, orada uzunluk sınırı yok.
      // Şemanın sınırını aşan ad bir sonraki açılışta siteyi düşürüyordu.
      const title = truncateText(raw.trim(), TITLE_LIMIT);
      if (!base || !title) return;
      const updated: Site = { ...base, meta: { ...base.meta, title: title } };
      siteRef.current = updated;
      setSite(updated);
      save(updated);
    },
    [save, siteRef],
  );

  /** Boş tuvaldeki "demo yükle" düğmeleri buraya bağlanıyor. */
  const loadDemo = useCallback(
    (id: string) => {
      const raw = DEMOS[id];
      if (!raw || !saveBeforeLeave()) return;
      const parsed = parseSite(raw);
      // Yeni kimlik: demo kullanıcının kendi kaydı olur, üstüne yazabilir.
      const updated: Site = { ...parsed, id: newId() };
      place(updated);
      save(updated);
    },
    [saveBeforeLeave, save, place],
  );

  useEffect(() => {
    setDemoLoader(
      loadDemo,
      Object.entries(DEMOS).map(([id, data]) => {
        const title = (data as { meta?: { title?: unknown } }).meta?.title;
        // "Demir Kepenk Sistemleri | İstanbul" -> "Demir Kepenk Sistemleri"
        return { id, name: typeof title === "string" && title.trim() ? title.split("|")[0].trim() : id };
      }),
    );
    return () => setDemoLoader(null, []);
  }, [loadDemo]);

  /**
   * JSON ya da zip aç: studio'nun "JSON indir" dosyası, indirilen projenin
   * content/site.json'ı (eski projelerde content/page.json) ya da projenin
   * zip'inin tamamı (lib/import-site.ts). Zip'te görseller de geri geliyor;
   * yalnızca JSON açılınca eksik kalan görsellerin sayısı söyleniyor.
   */
  const upload = useCallback(
    async (file: File) => {
      if (!saveBeforeLeave()) return;
      try {
        const result = await siteFromFile(file);
        /*
          Kurtarma JSON'u (ya da bu tarayıcıdan indirilmiş JSON) görselleri
          "kiln-img:" başvurusu olarak taşıyabiliyor. Çözülmeden tuvale
          konuyordu: görseller sayfa yenilenene kadar kırık görünüyordu.
        */
        const { site: parsed, missing: missingRefs } = await loadImages(result.site);
        // Kendi blokları kod: dosya başkasından geldiyse açılınca o kod bu
        // tarayıcıda çalışacak. Kullanıcı bilerek açsın.
        const customNames = (parsed.custom ?? []).map((b) => b.name);
        if (customNames.length && !window.confirm(ui(lang, "customImportConfirm", { names: customNames.join(", ") }))) {
          return;
        }
        place(parsed);
        save(parsed);
        const detail = [
          parsed.pages.length > 1 ? ui(lang, "loadedPages", { count: parsed.pages.length }) : null,
          // Ortak bloklar (menü, alt bilgi) her sayfada bir kez sayılmasın.
          ui(lang, "loadedBody", { count: new Set(allNodes(parsed).map((n) => n.id)).size }),
          result.embeddedCount ? ui(lang, "importImages", { count: result.embeddedCount }) : null,
          result.clone ? ui(lang, "importCopy") : null,
          result.repairs.length
            ? ui(lang, "importRepaired", {
                count: result.repairs.length,
                list: repairSummary(result.repairs),
              })
            : null,
        ]
          .filter(Boolean)
          .join(" · ");
        setNotice(
          result.missing.length
            ? {
                kind: "error",
                title: ui(lang, "importMissingTitle", { count: result.missing.length }),
                detail: `${ui(lang, "importMissingBody")} ${detail}`,
              }
            : missingRefs
              ? {
                  kind: "error",
                  title: ui(lang, "imagesMissingTitle", { count: missingRefs }),
                  detail: `${ui(lang, "imagesMissingBody")} ${detail}`,
                }
              : {
                  kind: "info",
                  title: ui(lang, "loadedTitle", { title: parsed.meta.title }),
                  detail: detail,
                },
        );
      } catch (err) {
        setNotice({
          kind: "error",
          title: ui(lang, "importErrorTitle"),
          detail:
            err instanceof RestoreError
              ? [
                  ui(
                    lang,
                    err.key,
                    err.key === "importUnknownBlocks" ? { types: err.detail ?? "" } : undefined,
                  ),
                  err.key === "importSchema" || err.key === "importBadJson" ? err.detail : null,
                ]
                  .filter(Boolean)
                  .join(" — ")
              : errorMessage(err),
        });
      }
    },
    [saveBeforeLeave, save, lang, repairSummary, setNotice, place],
  );

  /** Başka bir sayfayı düzenle. Bekleyen değişiklik siteRef'te; kaybolmuyor. */
  const selectPage = useCallback(
    (slug: string) => {
      const s = siteRef.current;
      if (!s || slug === activeSlug || !s.pages.some((p) => p.slug === slug)) return;
      siteRef.current = s;
      setSite(s);
      setActiveSlug(slug);
      setPages(s, slug);
      setReloadKey((k) => k + 1);
    },
    [activeSlug, siteRef],
  );

  /** Yeni sayfa ekler ve açar. Adres sorunluysa hata fırlatır; panel önceden denetliyor. */
  const addPageAction = useCallback(
    (updated: NewPage) => {
      const s = siteRef.current;
      if (!s) return;
      apply(addPage(s, updated), updated.slug);
    },
    [siteRef, apply],
  );

  /** Ad, adres, açıklama ya da arama ayarları. Adres değişince ona giden bağlantılar da değişir. */
  const updatePageAction = useCallback(
    (slug: string, change: PageChange) => {
      const s = siteRef.current;
      if (!s) return;
      const nextValue = updatePage(s, slug, change);
      const nextActive = activeSlug === slug && change.slug !== undefined ? change.slug : activeSlug;
      apply(nextValue, nextActive);
    },
    [activeSlug, siteRef, apply],
  );

  /** Sayfayı siler; açık sayfa silindiyse ana sayfaya dönülür. Onayı panel soruyor. */
  const deletePageAction = useCallback(
    (slug: string) => {
      const s = siteRef.current;
      if (!s || slug === HOME_PAGE) return;
      if (flush()) takeVersion(s.id, "delete");
      // Açık sayfa silindiyse kendi dilinin ana sayfasına dönülüyor.
      apply(deletePage(s, slug).site, activeSlug === slug ? langHomePage(slug, s.meta) : activeSlug);
    },
    [activeSlug, flush, siteRef, apply],
  );

  /**
   * İkinci dil (lib/pages.ts · ikinciDiliAc). Dil seçici bloğu sitenin
   * dilindeki sayfalara menünün altına, ikinci dilin ana sayfası da
   * birincilin kopyası olarak açılıyor; editör o sayfaya geçiyor ki
   * kullanıcı çevirmeye başlasın.
   */
  const enableSecondLang = useCallback(
    (code: string) => {
      const s = siteRef.current;
      if (!s) return;
      try {
        const langPicker = {
          id: `LanguageSwitch-${newId()}`,
          type: "LanguageSwitch",
          props: JSON.parse(JSON.stringify(languageSwitchConfig.defaultProps ?? {})) as Record<string, unknown>,
        };
        apply(addSecondLang(s, code, { langPicker }), code);
      } catch (err) {
        const key = err instanceof Error ? err.message : "";
        setNotice({
          kind: "error",
          title:
            key === "altLangInvalid" || key === "altLangExists" || key === "altLangTaken"
              ? ui(lang, key)
              : errorMessage(err),
        });
      }
    },
    [lang, setNotice, siteRef, apply],
  );

  /** İkinci dili ve bütün sayfalarını kaldırır. Onayı panel soruyor; önce sürüm alınıyor. */
  const disableSecondLang = useCallback(() => {
    const s = siteRef.current;
    if (!s) return;
    if (flush()) takeVersion(s.id, "delete");
    const code = secondLang(s.meta);
    apply(removeSecondLang(s), isInSecondLang(activeSlug, code) ? HOME_PAGE : activeSlug);
  }, [activeSlug, flush, siteRef, apply]);

  /** Sayfanın ikinci dildeki hâlini açar (varsa ona geçer) ve onu düzenlemeye başlar. */
  const openTranslation = useCallback(
    (slug: string) => {
      const s = siteRef.current;
      if (!s) return;
      try {
        const result = createTranslation(s, slug);
        apply(result.site, result.slug);
      } catch (err) {
        setNotice({
          kind: "error",
          title: err instanceof Error && err.message === "translationSource" ? ui(lang, "translationSource") : errorMessage(err),
        });
      }
    },
    [lang, setNotice, siteRef, apply],
  );

  const movePageAction = useCallback(
    (slug: string, direction: -1 | 1) => {
      const s = siteRef.current;
      if (!s) return;
      apply(movePage(s, slug, direction), activeSlug);
    },
    [activeSlug, siteRef, apply],
  );

  /**
   * Kendi bloğunu kaydeder. eskiAd: panelde düzenlenen bloğun önceki adı;
   * ad değiştiyse sayfalardaki bloklar yeni ada taşınıyor. Denetimi panel
   * yapıyor (derlenmeyen kaynak buraya gelmiyor).
   */
  const saveCustom = useCallback(
    (source: string, oldName?: string) => {
      const s = siteRef.current;
      if (!s) return;
      apply(writeCustomBlock(s, source, oldName) as Site, activeSlug);
    },
    [activeSlug, siteRef, apply],
  );

  /** Kendi bloğunu ve bütün kullanımlarını siler. Onayı panel soruyor. */
  const deleteCustom = useCallback(
    (name: string) => {
      const s = siteRef.current;
      if (!s) return;
      if (flush()) takeVersion(s.id, "delete");
      apply(deleteCustomBlock(s, name) as Site, activeSlug);
    },
    [activeSlug, flush, siteRef, apply],
  );

  /**
   * Sürüm geçmişi (lib/storage.ts). Liste panel açılınca ve her eylemden
   * sonra yeniden okunuyor; kayıt kendi başına sürüm ekleyebildiği için
   * sürekli tutulmuyor.
   */
  const [history, setHistory] = useState<VersionSummary[]>([]);
  const refreshHistory = useCallback(() => {
    const id = siteRef.current?.id;
    setHistory(id ? listVersions(id) : []);
  }, [siteRef]);

  /** Şu anki hâli adlı sürüm olarak sakla. Bekleyen değişiklik önce yazılıyor. */
  const saveVersion = useCallback(
    (name: string) => {
      const s = siteRef.current;
      if (!s) return;
      flush();
      const ok = takeVersion(s.id, "named", name);
      setNotice(
        ok ? { kind: "info", title: ui(lang, "historySaved") } : { kind: "error", title: ui(lang, "historyNotSaved") },
      );
      refreshHistory();
    },
    [flush, refreshHistory, lang, setNotice, siteRef],
  );

  /**
   * Bir sürüme dön. Şu anki hâl önce geçmişe ekleniyor: dönüş de geri
   * alınabiliyor. Geçmişe eklenemezse (kota) dönülmüyor; yoksa son hâl
   * hiçbir yerde kalmazdı. Açık sayfa sürümde de varsa açık kalıyor.
   */
  const restoreVersion = useCallback(
    async (time: number) => {
      const s = siteRef.current;
      if (!s) return;
      const dateText = versionTime(time, lang);
      if (!window.confirm(ui(lang, "historyRestoreConfirm", { date: dateText }))) return;
      if (!flush() || !takeVersion(s.id, "restore")) {
        setNotice({ kind: "error", title: ui(lang, "historyNotSaved") });
        return;
      }
      const version = versionSite(s.id, time);
      if (!version) {
        setNotice({ kind: "error", title: ui(lang, "historyGone") });
        refreshHistory();
        return;
      }
      const { site: resolved, missing } = await loadImages(version);
      setThemeTokens(resolved.tokens);
      setLocked(resolved.locked);
      const slug = resolved.pages.some((p) => p.slug === activeSlug) ? activeSlug : HOME_PAGE;
      apply(resolved, slug);
      refreshHistory();
      if (missing) missingImageWarning(missing);
      else {
        setNotice({
          kind: "info",
          title: ui(lang, "historyRestored", { date: dateText }),
          detail: ui(lang, "historyRestoredBody"),
        });
      }
    },
    [activeSlug, missingImageWarning, flush, refreshHistory, lang, setNotice, siteRef, apply],
  );

  /** Bir sürümü geçmişten sil; geri alınamadığı için sorarak. */
  const removeVersion = useCallback(
    (time: number) => {
      const s = siteRef.current;
      if (!s) return;
      if (!window.confirm(ui(lang, "historyDeleteConfirm", { date: versionTime(time, lang) }))) return;
      deleteVersion(s.id, time);
      refreshHistory();
    },
    [refreshHistory, lang, siteRef],
  );

  return {
    site,
    currentSite: currentSite ?? site,
    history,
    refreshHistory,
    saveVersion,
    restoreVersion,
    removeVersion,
    reloadKey,
    saveCustom,
    deleteCustom,
    activeSlug,
    selectPage,
    addPage: addPageAction,
    updatePage: updatePageAction,
    deletePage: deletePageAction,
    movePage: movePageAction,
    enableSecondLang,
    disableSecondLang,
    openTranslation,
    handleChange,
    saveRepair,
    handleTokens,
    handleMeta,
    reset,
    removeSite,
    openSiteById,
    newSite,
    rename,
    upload,
  };
}

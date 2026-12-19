"use client";

import { Puck } from "@puckeditor/core";
import "@puckeditor/core/puck.css";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { repairBlocks } from "@/lib/block-repair";
import { allFontVariables } from "@/lib/fonts";
import { PUCK, type UIKey, ui } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { secondLang, isInSecondLang, pageLang } from "@/lib/pages";
import { playAnimations, useReplayState } from "@/lib/replay-store";
import { siteToPuckData } from "@/puck/adapter";
import { createPuckConfig, puckOverrides } from "@/puck/config";
import { HistoryPanel } from "./HistoryPanel";
import { MetaPanel } from "./MetaPanel";
import { CustomBlocksPanel } from "./CustomBlocksPanel";
import { Notice } from "./Notice";
import { PagesPanel } from "./PagesPanel";
import { ThemePanel } from "./ThemePanel";
import { type PanelName, Toolbar } from "./Toolbar";
import { initialLayout, type NoticeState, type SetNotice, VIEWPORTS, pickNotice } from "./edit-utils";
import { useAutosave } from "./hooks/useAutosave";
import { useCanvasWarnings, type IncompleteReason } from "./hooks/useCanvasWarnings";
import { useDownloads } from "./hooks/useDownloads";
import { useCustomBlocks } from "./hooks/useCustomBlocks";
import { useSiteActions } from "./hooks/useSiteActions";

/** Eksik blok uyarısında her nedenin metni. */
const INCOMPLETE_KEYS: Record<IncompleteReason, UIKey> = {
  newsletter: "incompleteNewsletter",
  whatsapp: "incompleteWhatsApp",
  countdown: "incompleteCountdown",
};

/**
 * Üst çubuk Puck'ın başlığının yerine çiziliyor (overrides.header). Puck
 * override'ları bir kez kuruyor; çubuğun güncel değerleri bağlamdan
 * okunuyor, yoksa her render'da yeni bir override nesnesi Puck'ı baştan
 * kurdururdu.
 */
const ToolbarContext = createContext<Parameters<typeof Toolbar>[0] | null>(null);

function KilnHeader() {
  const p = useContext(ToolbarContext);
  return p ? <Toolbar {...p} /> : <header className="h-14 border-b border-[#ececee] bg-white" />;
}

const OVERRIDES = { ...puckOverrides, header: KilnHeader };

/** Bilgi bildirimi bu kadar süre sonra kendiliğinden kapanıyor. */
const INFO_MS = 6000;

/**
 * Editör. Sayfa yalnızca parçaları birleştiriyor; davranış kancalarda:
 *
 *   hooks/useAutosave       kayıt, çıkışta boşaltma, ⌘S, ikinci sekme
 *   hooks/useSiteActions    yükleme, değişiklik, site aç/yeni/sıfırla, içe aktarma, sayfalar
 *   hooks/useDownloads      JSON ve proje zip'i (Next.js ya da Astro)
 *   hooks/useCanvasWarnings h1 sayısı, ölü bağlantılar, boş formlar, eksik bloklar
 */
export default function EditPage() {
  const lang = useLang();
  const replay = useReplayState();

  // Kökteki lang sitenin dili (sunucuda); editör kendi arayüz dilinde.
  // Yanlış dil büyük harfe çevirmeyi bozuyordu ("Yazı tipi" -> "YAZI TIPI").
  useEffect(() => {
    const root = document.documentElement;
    const prev = root.lang;
    root.lang = lang;
    return () => {
      root.lang = prev;
    };
  }, [lang]);
  /** Sağdaki panellerden açık olan (en fazla biri). */
  const [openPanel, setOpenPanel] = useState<PanelName | null>(null);
  // Kapatılan "bozuk blok" uyarısı: aynı liste için yeniden çıkmasın.
  const [dismissedCorrupt, setDismissedCorrupt] = useState("");
  const [dismissedSuspended, setDismissedPending] = useState("");
  const [notice, setNoticeState] = useState<NoticeState>(null);
  const setNotice: SetNotice = useCallback(
    (n) => setNoticeState((prev) => pickNotice(prev, typeof n === "function" ? n(prev) : n)),
    [],
  );

  const record = useAutosave(lang, setNotice);
  const downloads = useDownloads(record.siteRef, lang, setNotice);
  const siteActions = useSiteActions({
    lang,
    setNotice,
    record,
    download: downloads.download,
  });
  const { site, reloadKey, activeSlug } = siteActions;

  // Etiketler config ağacına gömülü: dil değişince yeniden kurulmalı.
  // site burada henüz null olabilir (ilk kare, localStorage okunmadan);
  // hook'lar erken dönemeyeceği için varsayılana düşüyor.
  // İki dilli sitede blokların sabit metinleri açık sayfanın dilinde.
  const siteLang = site ? pageLang(activeSlug, site.meta) : "en";
  // Kendi blokları derlenmeden tuval kurulmuyor: sayfadaki tipleri tanınmazdı.
  const custom = useCustomBlocks(site?.custom, site?.id ?? null);
  const config = useMemo(
    () =>
      createPuckConfig(lang, siteLang, {
        compiled: custom.compiled,
        failed: custom.failed,
        suspended: custom.suspended,
      }),
    [lang, siteLang, custom.compiled, custom.failed, custom.suspended],
  );
  /** Blok türü başına varsayılan bağlantılar ("etiket\0adres"): ölü sayılmıyorlar. */
  const isDefaultLink = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const [type, component] of Object.entries(config.components)) {
      const keySet = new Set<string>();
      const walk = (v: unknown) => {
        if (Array.isArray(v)) return v.forEach(walk);
        if (!v || typeof v !== "object") return;
        const o = v as Record<string, unknown>;
        if (typeof o.href === "string") keySet.add(`${typeof o.label === "string" ? o.label : ""}\u0000${o.href}`);
        Object.values(o).forEach(walk);
      };
      walk(component.defaultProps);
      if (keySet.size) map.set(type, keySet);
    }
    return (type: string, label: string, href: string) => map.get(type)?.has(`${label}\u0000${href}`) ?? false;
  }, [config]);
  const warnings = useCanvasWarnings(siteActions.currentSite, activeSlug, isDefaultLink);

  /** Panellerden yalnızca biri açık; açık olana yeniden basmak kapatır. */
  const togglePanel = (which: PanelName) => {
    setOpenPanel((v) => (v === which ? null : which));
    // Liste açılırken okunuyor: kayıt arada kendi başına sürüm eklemiş olabilir.
    if (which === "history") siteActions.refreshHistory();
  };
  const closePanel = () => setOpenPanel(null);

  // Bilgi bildirimi birkaç saniye sonra kapanıyor; hata ve kalıcı olanlar
  // kullanıcı kapatana kadar kalıyor. Eskiden "Sürüm saklandı" sonraki
  // işlemlerde de duruyordu.
  useEffect(() => {
    if (!notice || notice.kind !== "info" || notice.persistent) return;
    const t = setTimeout(() => setNotice((n) => (n === notice ? null : n)), INFO_MS);
    return () => clearTimeout(t);
  }, [notice, setNotice]);

  // Türü bozuk ya da eksik blok verisi (elle düzenlenmiş, eski sürümden
  // kalmış JSON) bloğun varsayılanıyla onarılıyor; yoksa blok `.map` gibi
  // bir çağrıda çöküyordu. Kendi blokları derlenene kadar onların
  // varsayılanı bilinmiyor; o bloklara o ana kadar dokunulmuyor.
  const repairedState = useMemo(
    () =>
      site
        ? repairBlocks(site, (type) =>
            config.components[type]?.defaultProps as Record<string, unknown> | undefined,
          )
        : null,
    [site, config],
  );
  const { saveRepair } = siteActions;
  useEffect(() => {
    if (repairedState && site && repairedState !== site) saveRepair(repairedState);
  }, [repairedState, site, saveRepair]);

  // Puck bir seferde tek sayfayı düzenliyor: açık olanı.
  const data = useMemo(
    () => (repairedState ? siteToPuckData(repairedState, activeSlug) : null),
    [repairedState, activeSlug],
  );
  const previewHref = activeSlug
    ? `/preview/current?page=${encodeURIComponent(activeSlug)}`
    : "/preview/current";

  if (!site || !data) {
    return (
      <main className="flex min-h-screen items-center justify-center text-sm text-[#5a5a5a]">
        {ui(lang, "loading")}
      </main>
    );
  }

  const toolbar: Parameters<typeof Toolbar>[0] = {
    lang,
    site: { id: site.id, title: site.meta.title },
    saveStatus: record.saveStatus,
    lastSaved: record.lastSaved,
    busy: downloads.busy,
    replayDisabled: replay === "off",
    openPanel,
    pages: site.pages,
    activeSlug,
    previewHref,
    onSelectPage: siteActions.selectPage,
    onPanel: togglePanel,
    onOpenSite: (id) => void siteActions.openSiteById(id),
    onCreateSite: siteActions.newSite,
    onRenameSite: siteActions.rename,
    onDeleteSite: siteActions.removeSite,
    onUpload: (file) => void siteActions.upload(file),
    onDownloadProject: (kind) => void downloads.downloadProject(kind),
    projectType: downloads.projectType,
    onDownloadJson: downloads.downloadJson,
    onReplay: () => playAnimations(record.siteRef.current),
    onStartOver: siteActions.reset,
  };

  /** Sağ altta üst üste duran bildirimler: düzeni itmiyorlar. */
  const notices = [
    record.secondTab ? (
      <Notice
        key="ikinci-sekme"
        kind="error"
        title={ui(lang, "secondTabTitle")}
        detail={ui(lang, "secondTabBody")}
        lang={lang}
        onClose={record.dismissSecondTab}
      />
    ) : null,
    notice ? (
      <Notice
        key="notices"
        kind={notice.kind}
        title={notice.title}
        detail={notice.detail}
        action={notice.action}
        actions={notice.actions}
        lang={lang}
        onClose={() => setNotice(null)}
      />
    ) : null,
    custom.failed.length && custom.failed.join() !== dismissedCorrupt ? (
      <Notice
        key="ozel-bozuk"
        kind="error"
        title={ui(lang, "customBrokenTitle", { count: custom.failed.length })}
        detail={`${custom.failed.join(", ")} — ${ui(lang, "customBrokenBody")}`}
        lang={lang}
        action={{
          label: ui(lang, "customBlocks"),
          onClick: () => setOpenPanel("custom"),
        }}
        onClose={() => setDismissedCorrupt(custom.failed.join())}
      />
    ) : null,
    custom.suspended.length && custom.suspended.join() !== dismissedSuspended ? (
      <Notice
        key="ozel-askida"
        kind="warn"
        title={ui(lang, "customSafeTitle")}
        detail={`${custom.suspended.join(", ")} — ${ui(lang, "customSafeBody")}`}
        lang={lang}
        action={{ label: ui(lang, "customSafeAction"), onClick: custom.render }}
        onClose={() => setDismissedPending(custom.suspended.join())}
      />
    ) : null,
    warnings.h1Count > 1 ? (
      <Notice
        key="h1"
        kind="warn"
        title={ui(lang, "h1WarnTitle", { count: warnings.h1Count })}
        detail={ui(lang, "h1WarnBody")}
        lang={lang}
        onClose={warnings.dismissH1}
      />
    ) : null,
    warnings.deadLinks.length ? (
      <Notice
        key="olu"
        kind="warn"
        title={ui(lang, "deadLinkTitle", { count: warnings.deadLinks.length })}
        detail={warnings.deadLinks.map((l) => `${l.label} → ${l.href || "—"}`).join(" · ")}
        lang={lang}
        onClose={warnings.dismissDead}
      />
    ) : null,
    warnings.emptyForms.length ? (
      <Notice
        key="form"
        kind="warn"
        title={ui(lang, "formNowhereTitle", { count: warnings.emptyForms.length })}
        detail={`${warnings.emptyForms.join(" · ")} — ${ui(lang, "formNowhereBody")}`}
        lang={lang}
        onClose={warnings.dismissForm}
      />
    ) : null,
    warnings.incompleteBlocks.length ? (
      <Notice
        key="missing"
        kind="warn"
        title={ui(lang, "incompleteTitle", { count: warnings.incompleteBlocks.length })}
        detail={warnings.incompleteBlocks.map((b) => `${b.name}: ${ui(lang, INCOMPLETE_KEYS[b.reason])}`).join(" · ")}
        lang={lang}
        onClose={warnings.dismissIncomplete}
      />
    ) : null,
  ].filter(Boolean);

  const panel =
    openPanel === "pages" ? (
      <PagesPanel
        lang={lang}
        site={site}
        currentSite={() => record.siteRef.current ?? site}
        activeSlug={activeSlug}
        onSelect={siteActions.selectPage}
        onAdd={siteActions.addPage}
        onUpdate={siteActions.updatePage}
        onDelete={siteActions.deletePage}
        onMove={siteActions.movePage}
        onTranslate={siteActions.openTranslation}
        onClose={closePanel}
      />
    ) : openPanel === "custom" ? (
      <CustomBlocksPanel
        lang={lang}
        site={siteActions.currentSite ?? site}
        onSave={siteActions.saveCustom}
        onDelete={siteActions.deleteCustom}
        onClose={closePanel}
      />
    ) : openPanel === "meta" ? (
      <MetaPanel
        meta={site.meta}
        onChange={siteActions.handleMeta}
        secondLangPageCount={site.pages.filter((p) => isInSecondLang(p.slug, secondLang(site.meta))).length}
        onAltLangAdd={siteActions.enableSecondLang}
        onAltLangRemove={siteActions.disableSecondLang}
        onClose={closePanel}
      />
    ) : openPanel === "history" ? (
      <HistoryPanel
        lang={lang}
        versions={siteActions.history}
        onSave={siteActions.saveVersion}
        onRestore={(time) => void siteActions.restoreVersion(time)}
        onDelete={siteActions.removeVersion}
        onClose={closePanel}
      />
    ) : openPanel === "theme" ? (
      <ThemePanel tokens={site.tokens} onChange={siteActions.handleTokens} onClose={closePanel} />
    ) : null;

  return (
    // Tema panelinde font değiştirince önizleme anında dönsün diye
    // katalogdaki sekiz font da burada bağlı. Landing/preview bunu yapmaz.
    <div className={`${allFontVariables} kiln-editor relative h-dvh overflow-hidden`}>
      <ToolbarContext.Provider value={toolbar}>
        {/* Kendi blokları derlenirken yalnızca tuval bekliyor; paneller
            (ve kendi blokları panelinin "kaydedildi" iletisi) yerinde kalıyor. */}
        {!custom.ready ? (
          <div className="flex h-full items-center justify-center text-sm text-[#71717a]">
            {ui(lang, "loading")}
          </div>
        ) : (
          <Puck
            key={reloadKey}
            config={config}
            data={data}
            // Sayfa bu render'da sabitleniyor; eski tuvalden geç gelen değişiklik
            // başka bir sayfaya yazılamıyor (useSiteActions · handleChange).
            onChange={(d) => siteActions.handleChange(d, activeSlug)}
            overrides={OVERRIDES}
            dictionary={PUCK[lang]}
            viewports={VIEWPORTS}
            ui={initialLayout(typeof window === "undefined" ? 1280 : window.innerWidth)}
            headerTitle={site.meta.title}
            headerPath={previewHref}
          />
        )}
      </ToolbarContext.Provider>

      {/*
        Paneller tuvalin yanında değil ÜSTÜNDE açılıyor. Eskiden Puck'ın
        yanına bir sütun ekliyordu: 1440 px'te tuval %58'den %23'e
        düşüyor, telefonda 90 px kalıyordu. Masaüstünde sağ kenar
        çubuğunun üstüne binen bir çekmece, telefonda tam ekran.
      */}
      {panel ? (
        <div className="kiln-panel-layer fixed inset-x-0 bottom-0 top-14 z-[800] flex justify-end sm:pointer-events-none">
          <button
            type="button"
            aria-label={ui(lang, "close")}
            tabIndex={-1}
            className="absolute inset-0 bg-[#18181b]/20 sm:hidden"
            onClick={closePanel}
          />
          <div className="kiln-panel-box pointer-events-auto relative h-full w-full border-l border-[#ececee] bg-white shadow-[-16px_0_40px_-24px_rgba(24,24,27,0.35)] sm:w-[400px]">
            {panel}
          </div>
        </div>
      ) : null}

      {notices.length ? (
        <div className="pointer-events-none fixed bottom-20 right-4 z-[900] sm:bottom-4 flex w-[min(420px,calc(100vw-2rem))] flex-col gap-2">
          {notices}
        </div>
      ) : null}
    </div>
  );
}

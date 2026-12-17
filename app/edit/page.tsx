"use client";

import { Puck } from "@puckeditor/core";
import "@puckeditor/core/puck.css";
import { useCallback, useEffect, useMemo, useState } from "react";
import { bloklariOnar } from "@/lib/blok-onar";
import { allFontVariables } from "@/lib/fonts";
import { PUCK, type UIKey, ui } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { ikinciDil, ikinciDildeMi, sayfaDili } from "@/lib/pages";
import { playAnimations, useReplayState } from "@/lib/replay-store";
import { siteToPuckData } from "@/puck/adapter";
import { createPuckConfig, puckOverrides } from "@/puck/config";
import { GecmisPanel } from "./GecmisPanel";
import { MetaPanel } from "./MetaPanel";
import { OzelBloklarPanel } from "./OzelBloklarPanel";
import { Notice } from "./Notice";
import { PagesPanel } from "./PagesPanel";
import { ThemePanel } from "./ThemePanel";
import { Toolbar } from "./Toolbar";
import { INITIAL_UI, type NoticeState, type SetNotice, VIEWPORTS, bildirimSec } from "./edit-utils";
import { useAutosave } from "./hooks/useAutosave";
import { useCanvasWarnings, type EksikNeden } from "./hooks/useCanvasWarnings";
import { useDownloads } from "./hooks/useDownloads";
import { useOzelBloklar } from "./hooks/useOzelBloklar";
import { useSiteActions } from "./hooks/useSiteActions";

/** Eksik blok uyarısında her nedenin metni. */
const EKSIK_ANAHTAR: Record<EksikNeden, UIKey> = {
  newsletter: "incompleteNewsletter",
  whatsapp: "incompleteWhatsApp",
  countdown: "incompleteCountdown",
};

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
    const kok = document.documentElement;
    const onceki = kok.lang;
    kok.lang = lang;
    return () => {
      kok.lang = onceki;
    };
  }, [lang]);
  const [themeOpen, setThemeOpen] = useState(false);
  const [metaOpen, setMetaOpen] = useState(false);
  const [pagesOpen, setPagesOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  // Kapatılan "bozuk blok" uyarısı: aynı liste için yeniden çıkmasın.
  const [kapaliBozuk, setKapaliBozuk] = useState("");
  const [kapaliAskida, setKapaliAskida] = useState("");
  const [notice, setNoticeDurumu] = useState<NoticeState>(null);
  const setNotice: SetNotice = useCallback(
    (n) => setNoticeDurumu((onceki) => bildirimSec(onceki, typeof n === "function" ? n(onceki) : n)),
    [],
  );

  const kayit = useAutosave(lang, setNotice);
  const indirme = useDownloads(kayit.siteRef, lang, setNotice);
  const eylem = useSiteActions({
    lang,
    setNotice,
    kayit,
    indir: indirme.indir,
  });
  const { site, reloadKey, aktifSlug } = eylem;
  const uyari = useCanvasWarnings(eylem.guncelSite, aktifSlug);

  // Etiketler config ağacına gömülü: dil değişince yeniden kurulmalı.
  // site burada henüz null olabilir (ilk kare, localStorage okunmadan);
  // hook'lar erken dönemeyeceği için varsayılana düşüyor.
  // İki dilli sitede blokların sabit metinleri açık sayfanın dilinde.
  const siteDili = site ? sayfaDili(aktifSlug, site.meta) : "en";
  // Kendi blokları derlenmeden tuval kurulmuyor: sayfadaki tipleri tanınmazdı.
  const ozel = useOzelBloklar(site?.custom, site?.id ?? null);
  const config = useMemo(
    () =>
      createPuckConfig(lang, siteDili, {
        derlenen: ozel.derlenen,
        hatali: ozel.hatali,
        askida: ozel.askida,
      }),
    [lang, siteDili, ozel.derlenen, ozel.hatali, ozel.askida],
  );
  /** Panellerden yalnızca biri açık. */
  const panelAc = (hangisi: "pages" | "custom" | "theme" | "meta" | "history") => {
    setPagesOpen((v) => hangisi === "pages" && !v);
    setCustomOpen((v) => hangisi === "custom" && !v);
    setThemeOpen((v) => hangisi === "theme" && !v);
    setMetaOpen((v) => hangisi === "meta" && !v);
    setHistoryOpen((v) => hangisi === "history" && !v);
    // Liste açılırken okunuyor: kayıt arada kendi başına sürüm eklemiş olabilir.
    if (hangisi === "history") eylem.gecmisiYenile();
  };

  // Türü bozuk ya da eksik blok verisi (elle düzenlenmiş, eski sürümden
  // kalmış JSON) bloğun varsayılanıyla onarılıyor; yoksa blok `.map` gibi
  // bir çağrıda çöküyordu. Kendi blokları derlenene kadar onların
  // varsayılanı bilinmiyor; o bloklara o ana kadar dokunulmuyor.
  const onarilmis = useMemo(
    () =>
      site
        ? bloklariOnar(site, (tip) =>
            config.components[tip]?.defaultProps as Record<string, unknown> | undefined,
          )
        : null,
    [site, config],
  );
  const { onarimiKaydet } = eylem;
  useEffect(() => {
    if (onarilmis && site && onarilmis !== site) onarimiKaydet(onarilmis);
  }, [onarilmis, site, onarimiKaydet]);

  // Puck bir seferde tek sayfayı düzenliyor: açık olanı.
  const data = useMemo(
    () => (onarilmis ? siteToPuckData(onarilmis, aktifSlug) : null),
    [onarilmis, aktifSlug],
  );
  const previewHref = aktifSlug
    ? `/preview/current?sayfa=${encodeURIComponent(aktifSlug)}`
    : "/preview/current";

  if (!site || !data) {
    return (
      <main className="flex min-h-screen items-center justify-center text-sm text-[#5a5a5a]">
        {ui(lang, "loading")}
      </main>
    );
  }

  return (
    // Tema panelinde font değiştirince önizleme anında dönsün diye
    // katalogdaki sekiz font da burada bağlı. Landing/preview bunu yapmaz.
    <div className={`${allFontVariables} flex h-screen overflow-hidden`}>
      <div className="flex min-w-0 flex-1 flex-col">
        {notice ? (
          <Notice
            kind={notice.kind}
            title={notice.title}
            detail={notice.detail}
            action={notice.action}
            actions={notice.actions}
            lang={lang}
            onClose={() => setNotice(null)}
          />
        ) : null}
        {kayit.ikinciSekme ? (
          <Notice
            kind="error"
            title={ui(lang, "secondTabTitle")}
            detail={ui(lang, "secondTabBody")}
            lang={lang}
            onClose={kayit.kapatIkinciSekme}
          />
        ) : null}
        {uyari.h1Sayisi > 1 ? (
          <Notice
            kind="error"
            title={ui(lang, "h1WarnTitle", { count: uyari.h1Sayisi })}
            detail={ui(lang, "h1WarnBody")}
            lang={lang}
            onClose={uyari.kapatH1}
          />
        ) : null}
        {ozel.hatali.length && ozel.hatali.join() !== kapaliBozuk ? (
          <Notice
            kind="error"
            title={ui(lang, "customBrokenTitle", { count: ozel.hatali.length })}
            detail={`${ozel.hatali.join(", ")} — ${ui(lang, "customBrokenBody")}`}
            lang={lang}
            action={{
              label: ui(lang, "customBlocks"),
              onClick: () => panelAc("custom"),
            }}
            onClose={() => setKapaliBozuk(ozel.hatali.join())}
          />
        ) : null}
        {ozel.askida.length && ozel.askida.join() !== kapaliAskida ? (
          <Notice
            kind="error"
            title={ui(lang, "customSafeTitle")}
            detail={`${ozel.askida.join(", ")} — ${ui(lang, "customSafeBody")}`}
            lang={lang}
            action={{ label: ui(lang, "customSafeAction"), onClick: ozel.cizdir }}
            onClose={() => setKapaliAskida(ozel.askida.join())}
          />
        ) : null}
        {uyari.oluBaglantilar.length ? (
          <Notice
            kind="error"
            title={ui(lang, "deadLinkTitle", {
              count: uyari.oluBaglantilar.length,
            })}
            detail={uyari.oluBaglantilar
              .map((l) => `${l.label} → ${l.href || "—"}`)
              .join(" · ")}
            lang={lang}
            onClose={uyari.kapatOlu}
          />
        ) : null}
        {uyari.bosFormlar.length ? (
          <Notice
            kind="error"
            title={ui(lang, "formNowhereTitle", { count: uyari.bosFormlar.length })}
            detail={`${uyari.bosFormlar.join(" · ")} — ${ui(lang, "formNowhereBody")}`}
            lang={lang}
            onClose={uyari.kapatForm}
          />
        ) : null}
        {uyari.eksikBloklar.length ? (
          <Notice
            kind="error"
            title={ui(lang, "incompleteTitle", { count: uyari.eksikBloklar.length })}
            detail={uyari.eksikBloklar.map((b) => `${b.ad}: ${ui(lang, EKSIK_ANAHTAR[b.neden])}`).join(" · ")}
            lang={lang}
            onClose={uyari.kapatEksik}
          />
        ) : null}
        <div className="min-h-0 flex-1">
          {/* Kendi blokları derlenirken yalnızca tuval bekliyor; paneller
              (ve kendi blokları panelinin "kaydedildi" iletisi) yerinde kalıyor. */}
          {!ozel.hazir ? (
            <div className="flex h-full items-center justify-center text-sm text-[#5a5a5a]">
              {ui(lang, "loading")}
            </div>
          ) : (
            <Puck
              key={reloadKey}
              config={config}
              data={data}
              // Sayfa bu render'da sabitleniyor; eski tuvalden geç gelen değişiklik
              // başka bir sayfaya yazılamıyor (useSiteActions · handleChange).
              onChange={(d) => eylem.handleChange(d, aktifSlug)}
              overrides={puckOverrides}
              dictionary={PUCK[lang]}
              viewports={VIEWPORTS}
              ui={INITIAL_UI}
              headerTitle={site.meta.title}
              headerPath={previewHref}
              renderHeaderActions={() => (
                <Toolbar
                  lang={lang}
                  site={{ id: site.id, title: site.meta.title }}
                  kayitDurumu={kayit.kayitDurumu}
                  sonKayit={kayit.sonKayit}
                  busy={indirme.busy}
                  replayKapali={replay === "off"}
                  themeOpen={themeOpen}
                  metaOpen={metaOpen}
                  pagesOpen={pagesOpen}
                  pages={site.pages}
                  aktifSlug={aktifSlug}
                  previewHref={previewHref}
                  onSelectPage={eylem.sayfaSec}
                  customOpen={customOpen}
                  onTogglePages={() => panelAc("pages")}
                  onToggleCustom={() => panelAc("custom")}
                  onOpenSite={(id) => void eylem.siteAc(id)}
                  onCreateSite={eylem.yeniSite}
                  onRenameSite={eylem.yenidenAdlandir}
                  onDeleteSite={eylem.siteSil}
                  onUpload={(file) => void eylem.upload(file)}
                  onDownloadProject={() => void indirme.downloadProject()}
                  projeTuru={indirme.projeTuru}
                  onProjeTuru={indirme.setProjeTuru}
                  onDownloadJson={indirme.downloadJson}
                  onReplay={() => playAnimations(kayit.siteRef.current)}
                  onToggleTheme={() => panelAc("theme")}
                  onToggleMeta={() => panelAc("meta")}
                  historyOpen={historyOpen}
                  onToggleHistory={() => panelAc("history")}
                  onStartOver={eylem.sifirla}
                />
              )}
            />
          )}
        </div>
      </div>

      {pagesOpen ? (
        <PagesPanel
          lang={lang}
          site={site}
          guncelSite={() => kayit.siteRef.current ?? site}
          aktifSlug={aktifSlug}
          onSelect={eylem.sayfaSec}
          onAdd={eylem.sayfaEkle}
          onUpdate={eylem.sayfaGuncelle}
          onDelete={eylem.sayfaSil}
          onMove={eylem.sayfaTasi}
          onTranslate={eylem.ceviriAc}
          onClose={() => setPagesOpen(false)}
        />
      ) : null}

      {customOpen ? (
        <OzelBloklarPanel
          lang={lang}
          site={eylem.guncelSite ?? site}
          onSave={eylem.ozelKaydet}
          onDelete={eylem.ozelSil}
          onClose={() => setCustomOpen(false)}
        />
      ) : null}

      {metaOpen ? (
        <MetaPanel
          meta={site.meta}
          onChange={eylem.handleMeta}
          ikinciDilSayfasi={site.pages.filter((p) => ikinciDildeMi(p.slug, ikinciDil(site.meta))).length}
          onAltLangAdd={eylem.ikinciDilAc}
          onAltLangRemove={eylem.ikinciDilKapat}
          onClose={() => setMetaOpen(false)}
        />
      ) : null}

      {historyOpen ? (
        <GecmisPanel
          lang={lang}
          surumler={eylem.gecmis}
          onSave={eylem.surumSakla}
          onRestore={(zaman) => void eylem.surumeDon(zaman)}
          onDelete={eylem.surumuSil}
          onClose={() => setHistoryOpen(false)}
        />
      ) : null}

      {themeOpen ? (
        <ThemePanel
          tokens={site.tokens}
          onChange={eylem.handleTokens}
          onClose={() => setThemeOpen(false)}
        />
      ) : null}
    </div>
  );
}

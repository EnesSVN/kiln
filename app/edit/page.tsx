"use client";

import { Puck } from "@puckeditor/core";
import "@puckeditor/core/puck.css";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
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
import { type PanelAdi, Toolbar } from "./Toolbar";
import { baslangicArayuzu, type NoticeState, type SetNotice, VIEWPORTS, bildirimSec } from "./edit-utils";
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
 * Üst çubuk Puck'ın başlığının yerine çiziliyor (overrides.header). Puck
 * override'ları bir kez kuruyor; çubuğun güncel değerleri bağlamdan
 * okunuyor, yoksa her render'da yeni bir override nesnesi Puck'ı baştan
 * kurdururdu.
 */
const UstCubukBaglami = createContext<Parameters<typeof Toolbar>[0] | null>(null);

function KilnBasligi() {
  const p = useContext(UstCubukBaglami);
  return p ? <Toolbar {...p} /> : <header className="h-14 border-b border-[#ececee] bg-white" />;
}

const OVERRIDES = { ...puckOverrides, header: KilnBasligi };

/** Bilgi bildirimi bu kadar süre sonra kendiliğinden kapanıyor. */
const BILGI_MS = 6000;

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
  /** Sağdaki panellerden açık olan (en fazla biri). */
  const [acikPanel, setAcikPanel] = useState<PanelAdi | null>(null);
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
  /** Blok türü başına varsayılan bağlantılar ("etiket\0adres"): ölü sayılmıyorlar. */
  const varsayilanBaglanti = useMemo(() => {
    const harita = new Map<string, Set<string>>();
    for (const [tip, bilesen] of Object.entries(config.components)) {
      const kume = new Set<string>();
      const gez = (v: unknown) => {
        if (Array.isArray(v)) return v.forEach(gez);
        if (!v || typeof v !== "object") return;
        const o = v as Record<string, unknown>;
        if (typeof o.href === "string") kume.add(`${typeof o.label === "string" ? o.label : ""}\u0000${o.href}`);
        Object.values(o).forEach(gez);
      };
      gez(bilesen.defaultProps);
      if (kume.size) harita.set(tip, kume);
    }
    return (tip: string, label: string, href: string) => harita.get(tip)?.has(`${label}\u0000${href}`) ?? false;
  }, [config]);
  const uyari = useCanvasWarnings(eylem.guncelSite, aktifSlug, varsayilanBaglanti);

  /** Panellerden yalnızca biri açık; açık olana yeniden basmak kapatır. */
  const panelAc = (hangisi: PanelAdi) => {
    setAcikPanel((v) => (v === hangisi ? null : hangisi));
    // Liste açılırken okunuyor: kayıt arada kendi başına sürüm eklemiş olabilir.
    if (hangisi === "history") eylem.gecmisiYenile();
  };
  const panelKapat = () => setAcikPanel(null);

  // Bilgi bildirimi birkaç saniye sonra kapanıyor; hata ve kalıcı olanlar
  // kullanıcı kapatana kadar kalıyor. Eskiden "Sürüm saklandı" sonraki
  // işlemlerde de duruyordu.
  useEffect(() => {
    if (!notice || notice.kind !== "info" || notice.kalici) return;
    const t = setTimeout(() => setNotice((n) => (n === notice ? null : n)), BILGI_MS);
    return () => clearTimeout(t);
  }, [notice, setNotice]);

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

  const ustCubuk: Parameters<typeof Toolbar>[0] = {
    lang,
    site: { id: site.id, title: site.meta.title },
    kayitDurumu: kayit.kayitDurumu,
    sonKayit: kayit.sonKayit,
    busy: indirme.busy,
    replayKapali: replay === "off",
    acikPanel,
    pages: site.pages,
    aktifSlug,
    previewHref,
    onSelectPage: eylem.sayfaSec,
    onPanel: panelAc,
    onOpenSite: (id) => void eylem.siteAc(id),
    onCreateSite: eylem.yeniSite,
    onRenameSite: eylem.yenidenAdlandir,
    onDeleteSite: eylem.siteSil,
    onUpload: (file) => void eylem.upload(file),
    onDownloadProject: (tur) => void indirme.downloadProject(tur),
    projeTuru: indirme.projeTuru,
    onDownloadJson: indirme.downloadJson,
    onReplay: () => playAnimations(kayit.siteRef.current),
    onStartOver: eylem.sifirla,
  };

  /** Sağ altta üst üste duran bildirimler: düzeni itmiyorlar. */
  const bildirimler = [
    kayit.ikinciSekme ? (
      <Notice
        key="ikinci-sekme"
        kind="error"
        title={ui(lang, "secondTabTitle")}
        detail={ui(lang, "secondTabBody")}
        lang={lang}
        onClose={kayit.kapatIkinciSekme}
      />
    ) : null,
    notice ? (
      <Notice
        key="bildirim"
        kind={notice.kind}
        title={notice.title}
        detail={notice.detail}
        action={notice.action}
        actions={notice.actions}
        lang={lang}
        onClose={() => setNotice(null)}
      />
    ) : null,
    ozel.hatali.length && ozel.hatali.join() !== kapaliBozuk ? (
      <Notice
        key="ozel-bozuk"
        kind="error"
        title={ui(lang, "customBrokenTitle", { count: ozel.hatali.length })}
        detail={`${ozel.hatali.join(", ")} — ${ui(lang, "customBrokenBody")}`}
        lang={lang}
        action={{
          label: ui(lang, "customBlocks"),
          onClick: () => setAcikPanel("custom"),
        }}
        onClose={() => setKapaliBozuk(ozel.hatali.join())}
      />
    ) : null,
    ozel.askida.length && ozel.askida.join() !== kapaliAskida ? (
      <Notice
        key="ozel-askida"
        kind="warn"
        title={ui(lang, "customSafeTitle")}
        detail={`${ozel.askida.join(", ")} — ${ui(lang, "customSafeBody")}`}
        lang={lang}
        action={{ label: ui(lang, "customSafeAction"), onClick: ozel.cizdir }}
        onClose={() => setKapaliAskida(ozel.askida.join())}
      />
    ) : null,
    uyari.h1Sayisi > 1 ? (
      <Notice
        key="h1"
        kind="warn"
        title={ui(lang, "h1WarnTitle", { count: uyari.h1Sayisi })}
        detail={ui(lang, "h1WarnBody")}
        lang={lang}
        onClose={uyari.kapatH1}
      />
    ) : null,
    uyari.oluBaglantilar.length ? (
      <Notice
        key="olu"
        kind="warn"
        title={ui(lang, "deadLinkTitle", { count: uyari.oluBaglantilar.length })}
        detail={uyari.oluBaglantilar.map((l) => `${l.label} → ${l.href || "—"}`).join(" · ")}
        lang={lang}
        onClose={uyari.kapatOlu}
      />
    ) : null,
    uyari.bosFormlar.length ? (
      <Notice
        key="form"
        kind="warn"
        title={ui(lang, "formNowhereTitle", { count: uyari.bosFormlar.length })}
        detail={`${uyari.bosFormlar.join(" · ")} — ${ui(lang, "formNowhereBody")}`}
        lang={lang}
        onClose={uyari.kapatForm}
      />
    ) : null,
    uyari.eksikBloklar.length ? (
      <Notice
        key="eksik"
        kind="warn"
        title={ui(lang, "incompleteTitle", { count: uyari.eksikBloklar.length })}
        detail={uyari.eksikBloklar.map((b) => `${b.ad}: ${ui(lang, EKSIK_ANAHTAR[b.neden])}`).join(" · ")}
        lang={lang}
        onClose={uyari.kapatEksik}
      />
    ) : null,
  ].filter(Boolean);

  const panel =
    acikPanel === "pages" ? (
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
        onClose={panelKapat}
      />
    ) : acikPanel === "custom" ? (
      <OzelBloklarPanel
        lang={lang}
        site={eylem.guncelSite ?? site}
        onSave={eylem.ozelKaydet}
        onDelete={eylem.ozelSil}
        onClose={panelKapat}
      />
    ) : acikPanel === "meta" ? (
      <MetaPanel
        meta={site.meta}
        onChange={eylem.handleMeta}
        ikinciDilSayfasi={site.pages.filter((p) => ikinciDildeMi(p.slug, ikinciDil(site.meta))).length}
        onAltLangAdd={eylem.ikinciDilAc}
        onAltLangRemove={eylem.ikinciDilKapat}
        onClose={panelKapat}
      />
    ) : acikPanel === "history" ? (
      <GecmisPanel
        lang={lang}
        surumler={eylem.gecmis}
        onSave={eylem.surumSakla}
        onRestore={(zaman) => void eylem.surumeDon(zaman)}
        onDelete={eylem.surumuSil}
        onClose={panelKapat}
      />
    ) : acikPanel === "theme" ? (
      <ThemePanel tokens={site.tokens} onChange={eylem.handleTokens} onClose={panelKapat} />
    ) : null;

  return (
    // Tema panelinde font değiştirince önizleme anında dönsün diye
    // katalogdaki sekiz font da burada bağlı. Landing/preview bunu yapmaz.
    <div className={`${allFontVariables} kiln-editor relative h-dvh overflow-hidden`}>
      <UstCubukBaglami.Provider value={ustCubuk}>
        {/* Kendi blokları derlenirken yalnızca tuval bekliyor; paneller
            (ve kendi blokları panelinin "kaydedildi" iletisi) yerinde kalıyor. */}
        {!ozel.hazir ? (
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
            onChange={(d) => eylem.handleChange(d, aktifSlug)}
            overrides={OVERRIDES}
            dictionary={PUCK[lang]}
            viewports={VIEWPORTS}
            ui={baslangicArayuzu(typeof window === "undefined" ? 1280 : window.innerWidth)}
            headerTitle={site.meta.title}
            headerPath={previewHref}
          />
        )}
      </UstCubukBaglami.Provider>

      {/*
        Paneller tuvalin yanında değil ÜSTÜNDE açılıyor. Eskiden Puck'ın
        yanına bir sütun ekliyordu: 1440 px'te tuval %58'den %23'e
        düşüyor, telefonda 90 px kalıyordu. Masaüstünde sağ kenar
        çubuğunun üstüne binen bir çekmece, telefonda tam ekran.
      */}
      {panel ? (
        <div className="kiln-panel-katmani fixed inset-x-0 bottom-0 top-14 z-[800] flex justify-end sm:pointer-events-none">
          <button
            type="button"
            aria-label={ui(lang, "close")}
            tabIndex={-1}
            className="absolute inset-0 bg-[#18181b]/20 sm:hidden"
            onClick={panelKapat}
          />
          <div className="kiln-panel-kutu pointer-events-auto relative h-full w-full border-l border-[#ececee] bg-white shadow-[-16px_0_40px_-24px_rgba(24,24,27,0.35)] sm:w-[400px]">
            {panel}
          </div>
        </div>
      ) : null}

      {bildirimler.length ? (
        <div className="pointer-events-none fixed bottom-20 right-4 z-[900] sm:bottom-4 flex w-[min(420px,calc(100vw-2rem))] flex-col gap-2">
          {bildirimler}
        </div>
      ) : null}
    </div>
  );
}

import { createUsePuck } from "@puckeditor/core";
import { type ReactNode, useEffect, useRef } from "react";
import type { ProjeTuru } from "@/lib/export";
import { LANGS, type Lang, ui } from "@/lib/i18n";
import { setLang } from "@/lib/lang-store";
import { KayitGostergesi, type KayitDurumu } from "./KayitGostergesi";
import { SiteSwitcher } from "./SiteSwitcher";
import {
  AsagiOkIkon,
  AyarlarIkon,
  DahaIkon,
  DilIkon,
  GecmisIkon,
  GeriAlIkon,
  GozIkon,
  IndirIkon,
  KodIkon,
  OynatIkon,
  SagPanelIkon,
  SayfalarIkon,
  SifirlaIkon,
  SolPanelIkon,
  TemaIkon,
  TikIkon,
  YineleIkon,
} from "./ikonlar";
import { Menu, MenuAyrac, MenuBaslik, MenuOgesi } from "./Menu";

const usePuck = createUsePuck();

/** Tek simgeli kare düğme. */
const ikonDugme =
  "h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#52525b] outline-none transition-colors hover:bg-[#f4f4f5] hover:text-[#18181b] focus-visible:ring-2 focus-visible:ring-[#6366f1] disabled:pointer-events-none disabled:opacity-35";

/** Panel düğmesi: simge, geniş ekranda yanında etiket. Açıkken dolgulu. */
function panelDugme(acik: boolean) {
  return `inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-2.5 text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#6366f1] ${
    acik ? "bg-[#eef2ff] text-[#4338ca]" : "text-[#52525b] hover:bg-[#f4f4f5] hover:text-[#18181b]"
  }`;
}

const ikincilDugme =
  "h-9 shrink-0 items-center gap-2 rounded-lg border border-[#e4e4e7] bg-white px-2.5 text-[13px] font-medium text-[#18181b] outline-none transition-colors hover:border-[#d4d4d8] hover:bg-[#fafafa] focus-visible:ring-2 focus-visible:ring-[#6366f1] lg:px-3";

const birincilDugme =
  "inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-[#18181b] px-3 text-[13px] font-medium text-white outline-none transition-colors hover:bg-[#27272a] focus-visible:ring-2 focus-visible:ring-[#6366f1] focus-visible:ring-offset-2 disabled:opacity-60";

export type PanelAdi = "pages" | "custom" | "theme" | "meta" | "history";

/**
 * Editörün üst çubuğu. Puck'ın kendi başlığının YERİNE çiziliyor
 * (overrides.header): eskiden on dört düğme Puck'ın araç hücresine
 * sığmıyor, 1440 px'te "Önizleme" ekran dışında kalıyor, yazılar dört
 * satıra kırılıp çubuğu 125 px'e çıkarıyordu.
 *
 * Düzen tek satır, 56 px:
 *   sol    site seçici · sayfa seçici
 *   orta   geri al / yinele · kayıt durumu
 *   sağ    paneller · Diğer · Önizleme · Dışa aktar
 *
 * Dar ekranda paneller "Diğer" menüsüne giriyor; hiçbir düğme ekran
 * dışında kalmıyor. Durum tutmuyor (dosya seçicinin ref'i hariç).
 */
export function Toolbar({
  lang,
  site,
  kayitDurumu,
  sonKayit,
  busy,
  replayKapali,
  acikPanel,
  pages,
  aktifSlug,
  previewHref,
  onSelectPage,
  onPanel,
  onOpenSite,
  onCreateSite,
  onRenameSite,
  onDeleteSite,
  onUpload,
  onDownloadProject,
  projeTuru,
  onDownloadJson,
  onReplay,
  onStartOver,
}: {
  lang: Lang;
  site: { id: string; title: string };
  kayitDurumu: KayitDurumu;
  sonKayit: string | null;
  busy: boolean;
  replayKapali: boolean;
  acikPanel: PanelAdi | null;
  pages: { slug: string; title: string }[];
  aktifSlug: string;
  /** Önizleme düzenlenen sayfayı açsın. */
  previewHref: string;
  onSelectPage: (slug: string) => void;
  onPanel: (panel: PanelAdi) => void;
  onOpenSite: (id: string) => void;
  onCreateSite: () => void;
  onRenameSite: (title: string) => void;
  onDeleteSite: (id: string) => boolean;
  onUpload: (file: File) => void;
  onDownloadProject: (tur: ProjeTuru) => void;
  /** Son indirilen proje türü: menüde işaretli duruyor. */
  projeTuru: ProjeTuru;
  onDownloadJson: () => void;
  onReplay: () => void;
  onStartOver: () => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const geriAlinabilir = usePuck((s) => s.history.hasPast);
  const yinelenebilir = usePuck((s) => s.history.hasFuture);
  const geri = usePuck((s) => s.history.back);
  const ileri = usePuck((s) => s.history.forward);
  const dispatch = usePuck((s) => s.dispatch);
  const solAcik = usePuck((s) => s.appState.ui.leftSideBarVisible);
  const sagAcik = usePuck((s) => s.appState.ui.rightSideBarVisible);

  /** Puck'ın kendi düğmesiyle aynı: dar ekranda öteki kenar çubuğu kapanır. */
  const kenarCubugu = (taraf: "left" | "right") => {
    const genis = window.matchMedia?.("(min-width: 638px)").matches ?? true;
    const gorunur = taraf === "left" ? solAcik : sagAcik;
    dispatch({
      type: "setUi",
      ui: {
        [`${taraf}SideBarVisible`]: !gorunur,
        ...(!genis ? { [taraf === "left" ? "rightSideBarVisible" : "leftSideBarVisible"]: false } : {}),
      },
    });
  };

  /*
    Dar ekranda (Puck'ın kırılımı 638px) blok seçmek alanları açmıyordu:
    seçimden sonra alttaki "Ayarlar"a ayrıca basmak gerekiyordu. Seçim
    değişince alanlar paneli kendiliğinden açılıyor; geniş ekranda alanlar
    zaten sağda duruyor.
  */
  const seciliId = usePuck((s) => (s.selectedItem?.props as { id?: string } | undefined)?.id ?? null);
  useEffect(() => {
    if (!seciliId) return;
    if (window.matchMedia?.("(min-width: 638px)").matches ?? true) return;
    dispatch({ type: "setUi", ui: { plugin: { current: "fields" }, leftSideBarVisible: true } });
  }, [seciliId, dispatch]);

  /*
    Puck geçmişi içerikle birlikte arayüz durumunu da geri alıyor: ilk
    değişiklik geri alınınca blok seçimi de gidiyor, telefonda alt panel
    ayarlardan blok listesine dönüyordu. Geri alınan blok hâlâ sayfadaysa
    seçim yeniden kuruluyor; düzenlenen yer kaybolmuyor.
  */
  const secimiKoru = useRef<string | null>(null);
  const seciciBul = usePuck((s) => s.getSelectorForId);
  const veri = usePuck((s) => s.appState.data);
  const gecmisAdimi = (adim: () => void) => {
    secimiKoru.current = seciliId;
    adim();
  };
  useEffect(() => {
    const id = secimiKoru.current;
    if (!id) return;
    secimiKoru.current = null;
    if (id === seciliId) return;
    const secici = seciciBul(id);
    if (secici) dispatch({ type: "setUi", ui: { itemSelector: secici } });
  }, [veri, seciliId, seciciBul, dispatch]);

  const aktifSayfa = pages.find((p) => p.slug === aktifSlug);

  const paneller: { ad: PanelAdi; etiket: string; simge: ReactNode; genisEtiket: boolean }[] = [
    { ad: "pages", etiket: ui(lang, "pages"), simge: <SayfalarIkon />, genisEtiket: true },
    { ad: "theme", etiket: ui(lang, "theme"), simge: <TemaIkon />, genisEtiket: true },
    { ad: "meta", etiket: ui(lang, "pageInfo"), simge: <AyarlarIkon />, genisEtiket: false },
    { ad: "history", etiket: ui(lang, "history"), simge: <GecmisIkon />, genisEtiket: false },
    { ad: "custom", etiket: ui(lang, "customBlocks"), simge: <KodIkon />, genisEtiket: false },
  ];

  return (
    <header className="kiln-ust-cubuk flex h-14 w-full min-w-0 items-center gap-1 border-b border-[#ececee] bg-white px-2 sm:gap-1.5 sm:px-3">
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json,application/zip,.zip"
        className="hidden"
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          // Aynı dosya tekrar seçilebilsin diye input sıfırlanıyor.
          e.currentTarget.value = "";
          if (file) onUpload(file);
        }}
      />

      {/* ---------------------------------------------------------- sol */}
      <button
        type="button"
        className={`${ikonDugme} hidden sm:inline-flex`}
        aria-label={ui(lang, "edToggleLeft")}
        title={ui(lang, "edToggleLeft")}
        aria-pressed={solAcik}
        onClick={() => kenarCubugu("left")}
      >
        <SolPanelIkon />
      </button>

      <SiteSwitcher
        currentId={site.id}
        currentTitle={site.title}
        onOpen={onOpenSite}
        onCreate={onCreateSite}
        onRename={onRenameSite}
        onDelete={onDeleteSite}
        onUpload={() => fileInput.current?.click()}
      />

      <span aria-hidden="true" className="hidden text-[18px] font-light text-[#d4d4d8] sm:inline">
        /
      </span>

      <Menu
        etiket={ui(lang, "pageCurrent")}
        hizala="sol"
        genislik={300}
        tetikSinifi="group flex h-9 min-w-0 max-w-[200px] shrink items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-[#3f3f46] outline-none hover:bg-[#f4f4f5] focus-visible:ring-2 focus-visible:ring-[#6366f1]"
        tetik={
          <>
            <SayfalarIkon boyut={15} className="shrink-0 text-[#a1a1aa]" />
            <span className="min-w-0 truncate">{aktifSayfa?.title || ui(lang, "pageHome")}</span>
            <AsagiOkIkon boyut={14} className="shrink-0 text-[#a1a1aa] group-hover:text-[#52525b]" />
          </>
        }
      >
        {(kapat) => (
          <>
            <MenuBaslik>{ui(lang, "edPagesHead")}</MenuBaslik>
            <div className="max-h-[320px] overflow-y-auto">
              {pages.map((p) => (
                <MenuOgesi
                  key={p.slug || "/"}
                  rol="menuitemradio"
                  secili={p.slug === aktifSlug}
                  simge={
                    <span className="flex w-4 text-[#4f46e5]">{p.slug === aktifSlug ? <TikIkon boyut={15} /> : null}</span>
                  }
                  ipucu={`/${p.slug}`}
                  onClick={() => {
                    kapat();
                    if (p.slug !== aktifSlug) onSelectPage(p.slug);
                  }}
                >
                  {p.title}
                </MenuOgesi>
              ))}
            </div>
            <MenuAyrac />
            <MenuOgesi
              simge={<SayfalarIkon />}
              onClick={() => {
                kapat();
                if (acikPanel !== "pages") onPanel("pages");
              }}
            >
              {ui(lang, "edManagePages")}
            </MenuOgesi>
          </>
        )}
      </Menu>

      {/* --------------------------------------------------------- orta */}
      <div className="flex min-w-0 flex-1 items-center justify-center gap-0.5">
        <button
          type="button"
          className={`${ikonDugme} hidden md:inline-flex`}
          aria-label={ui(lang, "edUndo")}
          title={`${ui(lang, "edUndo")} (⌘Z)`}
          disabled={!geriAlinabilir}
          onClick={() => gecmisAdimi(geri)}
        >
          <GeriAlIkon />
        </button>
        <button
          type="button"
          className={`${ikonDugme} hidden md:inline-flex`}
          aria-label={ui(lang, "edRedo")}
          title={`${ui(lang, "edRedo")} (⇧⌘Z)`}
          disabled={!yinelenebilir}
          onClick={() => gecmisAdimi(ileri)}
        >
          <YineleIkon />
        </button>
        <span className="ml-1 hidden min-w-0 md:inline-flex">
          <KayitGostergesi durum={kayitDurumu} sonKayit={sonKayit} lang={lang} />
        </span>
      </div>

      {/* ---------------------------------------------------------- sağ */}
      <div className="hidden items-center gap-0.5 md:flex">
        {paneller.map((p) => (
          <button
            key={p.ad}
            type="button"
            className={panelDugme(acikPanel === p.ad)}
            aria-label={p.etiket}
            title={p.etiket}
            aria-pressed={acikPanel === p.ad}
            onClick={() => onPanel(p.ad)}
          >
            {p.simge}
            <span className={p.genisEtiket ? "hidden xl:inline" : "hidden min-[1600px]:inline"}>{p.etiket}</span>
          </button>
        ))}
      </div>

      <Menu etiket={ui(lang, "edMore")} tetikSinifi={`${ikonDugme} inline-flex`} genislik={250} tetik={<DahaIkon />}>
        {(kapat) => (
          <>
            {/* Dar ekranda geri al, paneller ve önizleme burada. Geri al
                menüyü kapatmıyor: art arda birkaç adım geri gidilebilsin. */}
            <div className="md:hidden">
              <MenuOgesi simge={<GeriAlIkon />} disabled={!geriAlinabilir} onClick={() => gecmisAdimi(geri)}>
                {ui(lang, "edUndo")}
              </MenuOgesi>
              <MenuOgesi simge={<YineleIkon />} disabled={!yinelenebilir} onClick={() => gecmisAdimi(ileri)}>
                {ui(lang, "edRedo")}
              </MenuOgesi>
              <MenuAyrac />
              {paneller.map((p) => (
                <MenuOgesi
                  key={p.ad}
                  simge={p.simge}
                  secili={acikPanel === p.ad}
                  onClick={() => {
                    kapat();
                    onPanel(p.ad);
                  }}
                >
                  {p.etiket}
                </MenuOgesi>
              ))}
              <MenuOgesi
                simge={<GozIkon />}
                onClick={() => {
                  kapat();
                  window.open(previewHref, "_blank", "noreferrer");
                }}
              >
                {ui(lang, "preview")}
              </MenuOgesi>
              <MenuAyrac />
            </div>
            <MenuOgesi
              simge={<OynatIkon />}
              disabled={!replayKapali}
              onClick={() => {
                kapat();
                onReplay();
              }}
            >
              {ui(lang, "playAnimationShort")}
            </MenuOgesi>
            <MenuAyrac />
            <MenuBaslik>{ui(lang, "edEditorLang")}</MenuBaslik>
            {LANGS.map((l) => (
              <MenuOgesi
                key={l}
                rol="menuitemradio"
                secili={l === lang}
                simge={l === lang ? <TikIkon /> : <DilIkon />}
                onClick={() => {
                  kapat();
                  setLang(l);
                }}
              >
                {l === "tr" ? "Türkçe" : "English"}
              </MenuOgesi>
            ))}
            <MenuAyrac />
            <MenuOgesi
              simge={<SifirlaIkon />}
              tehlikeli
              onClick={() => {
                kapat();
                onStartOver();
              }}
            >
              {ui(lang, "startOver")}
            </MenuOgesi>
          </>
        )}
      </Menu>

      <a
        className={`${ikincilDugme} hidden md:inline-flex`}
        href={previewHref}
        target="_blank"
        rel="noreferrer"
        aria-label={ui(lang, "preview")}
        title={ui(lang, "preview")}
      >
        <GozIkon />
        <span className="hidden lg:inline">{ui(lang, "preview")}</span>
      </a>

      <Menu
        etiket={ui(lang, "edExport")}
        tetikSinifi={birincilDugme}
        genislik={260}
        tetik={
          <>
            <IndirIkon />
            <span className="hidden sm:inline">{busy ? "…" : ui(lang, "edExport")}</span>
          </>
        }
      >
        {(kapat) => (
          <>
            <MenuBaslik>{ui(lang, "edExportHead")}</MenuBaslik>
            {(["next", "astro"] as const).map((tur) => (
              <MenuOgesi
                key={tur}
                disabled={busy}
                simge={<IndirIkon />}
                ipucu={projeTuru === tur ? "✓ .zip" : ".zip"}
                onClick={() => {
                  kapat();
                  onDownloadProject(tur);
                }}
              >
                {ui(lang, tur === "next" ? "edExportNext" : "edExportAstro")}
              </MenuOgesi>
            ))}
            <MenuAyrac />
            <MenuBaslik>{ui(lang, "edBackupHead")}</MenuBaslik>
            <MenuOgesi
              simge={<IndirIkon />}
              ipucu=".json"
              onClick={() => {
                kapat();
                onDownloadJson();
              }}
            >
              {ui(lang, "downloadJson")}
            </MenuOgesi>
          </>
        )}
      </Menu>

      <button
        type="button"
        className={`${ikonDugme} hidden sm:inline-flex`}
        aria-label={ui(lang, "edToggleRight")}
        title={ui(lang, "edToggleRight")}
        aria-pressed={sagAcik}
        onClick={() => kenarCubugu("right")}
      >
        <SagPanelIkon />
      </button>
    </header>
  );
}

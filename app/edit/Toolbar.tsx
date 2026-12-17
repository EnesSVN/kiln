import { useRef } from "react";
import type { ProjeTuru } from "@/lib/export";
import { LANGS, type Lang, ui } from "@/lib/i18n";
import { setLang } from "@/lib/lang-store";
import { KayitGostergesi, type KayitDurumu } from "./KayitGostergesi";
import { SiteSwitcher } from "./SiteSwitcher";
import { buttonClass, primaryButtonClass } from "./edit-utils";

/**
 * Puck üst çubuğundaki düğmeler. Durum tutmuyor (dosya seçicinin ref'i
 * hariç); her eylem sayfanın kancalarından geliyor.
 */
export function Toolbar({
  lang,
  site,
  kayitDurumu,
  sonKayit,
  busy,
  replayKapali,
  themeOpen,
  metaOpen,
  pagesOpen,
  customOpen,
  pages,
  aktifSlug,
  previewHref,
  onSelectPage,
  onTogglePages,
  onToggleCustom,
  onOpenSite,
  onCreateSite,
  onRenameSite,
  onDeleteSite,
  onUpload,
  onDownloadProject,
  projeTuru,
  onProjeTuru,
  onDownloadJson,
  onReplay,
  onToggleTheme,
  onToggleMeta,
  historyOpen,
  onToggleHistory,
  onStartOver,
}: {
  lang: Lang;
  site: { id: string; title: string };
  kayitDurumu: KayitDurumu;
  sonKayit: string | null;
  busy: boolean;
  replayKapali: boolean;
  themeOpen: boolean;
  metaOpen: boolean;
  pagesOpen: boolean;
  customOpen: boolean;
  pages: { slug: string; title: string }[];
  aktifSlug: string;
  /** Önizleme düzenlenen sayfayı açsın. */
  previewHref: string;
  onSelectPage: (slug: string) => void;
  onTogglePages: () => void;
  onToggleCustom: () => void;
  onOpenSite: (id: string) => void;
  onCreateSite: () => void;
  onRenameSite: (title: string) => void;
  onDeleteSite: (id: string) => boolean;
  onUpload: (file: File) => void;
  onDownloadProject: () => void;
  /** İndirilecek proje: Next.js ya da Astro. */
  projeTuru: ProjeTuru;
  onProjeTuru: (tur: ProjeTuru) => void;
  onDownloadJson: () => void;
  onReplay: () => void;
  onToggleTheme: () => void;
  onToggleMeta: () => void;
  historyOpen: boolean;
  onToggleHistory: () => void;
  onStartOver: () => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);

  return (
    <div className="flex items-center gap-2">
      <KayitGostergesi durum={kayitDurumu} sonKayit={sonKayit} lang={lang} />
      <SiteSwitcher
        currentId={site.id}
        currentTitle={site.title}
        onOpen={onOpenSite}
        onCreate={onCreateSite}
        onRename={onRenameSite}
        onDelete={onDeleteSite}
        className={buttonClass}
      />
      {/* Tek sayfalı sitede seçici gereksiz; "Sayfalar" düğmesi yine orada. */}
      {pages.length > 1 ? (
        <select
          className={`${buttonClass} max-w-[180px] cursor-pointer`}
          aria-label={ui(lang, "pageCurrent")}
          title={ui(lang, "pageCurrent")}
          value={aktifSlug}
          onChange={(e) => onSelectPage(e.currentTarget.value)}
        >
          {pages.map((p) => (
            <option key={p.slug || "/"} value={p.slug}>
              {p.title}
            </option>
          ))}
        </select>
      ) : null}
      <button
        type="button"
        className={pagesOpen ? primaryButtonClass : buttonClass}
        onClick={onTogglePages}
      >
        {ui(lang, "pages")}
      </button>
      <button
        type="button"
        className={customOpen ? primaryButtonClass : buttonClass}
        onClick={onToggleCustom}
      >
        {ui(lang, "customBlocks")}
      </button>
      <select
        className={`${buttonClass} cursor-pointer`}
        aria-label={ui(lang, "langLabel")}
        value={lang}
        onChange={(e) => setLang(e.currentTarget.value as Lang)}
      >
        {LANGS.map((l) => (
          <option key={l} value={l}>
            {l.toUpperCase()}
          </option>
        ))}
      </select>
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
      <select
        className={`${buttonClass} cursor-pointer`}
        aria-label={ui(lang, "downloadFormat")}
        title={ui(lang, "downloadFormat")}
        value={projeTuru}
        onChange={(e) => onProjeTuru(e.currentTarget.value as ProjeTuru)}
      >
        <option value="next">{"Next.js"}</option>
        <option value="astro">{"Astro"}</option>
      </select>
      <button
        type="button"
        className={primaryButtonClass}
        onClick={onDownloadProject}
        disabled={busy}
      >
        {busy ? "…" : ui(lang, "download")}
      </button>
      <button type="button" className={buttonClass} onClick={onDownloadJson}>
        {ui(lang, "downloadJson")}
      </button>
      <button
        type="button"
        className={buttonClass}
        onClick={() => fileInput.current?.click()}
      >
        {ui(lang, "uploadJson")}
      </button>
      <button
        type="button"
        className={buttonClass}
        disabled={!replayKapali}
        onClick={onReplay}
        title={ui(lang, "playAnimation")}
      >
        {replayKapali ? ui(lang, "playAnimationShort") : "…"}
      </button>
      <button
        type="button"
        className={themeOpen ? primaryButtonClass : buttonClass}
        onClick={onToggleTheme}
      >
        {ui(lang, "theme")}
      </button>
      <button
        type="button"
        className={metaOpen ? primaryButtonClass : buttonClass}
        onClick={onToggleMeta}
      >
        {ui(lang, "pageInfo")}
      </button>
      <button
        type="button"
        className={historyOpen ? primaryButtonClass : buttonClass}
        onClick={onToggleHistory}
      >
        {ui(lang, "history")}
      </button>
      <button type="button" className={buttonClass} onClick={onStartOver}>
        {ui(lang, "startOver")}
      </button>
      <a
        className={buttonClass}
        href={previewHref}
        target="_blank"
        rel="noreferrer"
      >
        {ui(lang, "preview")}
      </a>
    </div>
  );
}

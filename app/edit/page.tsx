"use client";

import { Puck } from "@puckeditor/core";
import "@puckeditor/core/puck.css";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { repairBlocks } from "@/lib/block-repair";
import { allFontVariables } from "@/lib/fonts";
import { blocks } from "@/blocks";
import { PUCK, type UIKey, ui } from "@/lib/i18n";
import { foreignTypes } from "@/lib/import-core";
import { useLang } from "@/lib/lang-store";
import { secondLang, isInSecondLang, pageLang } from "@/lib/pages";
import { playAnimations, useReplayState } from "@/lib/replay-store";
import { siteToPuckData } from "@/puck/adapter";
import { createPuckConfig, puckOverrides } from "@/puck/config";
import { HistoryPanel } from "./HistoryPanel";
import { MetaPanel } from "./MetaPanel";
import { CollectionsPanel } from "./CollectionsPanel";
import { CustomBlocksPanel } from "./CustomBlocksPanel";
import { Notice } from "./Notice";
import { PagesPanel } from "./PagesPanel";
import { ThemePanel } from "./ThemePanel";
import { GitHubPanel } from "./GitHubPanel";
import { type PanelName, Toolbar } from "./Toolbar";
import { initialLayout, type NoticeState, type SetNotice, VIEWPORTS, pickNotice } from "./edit-utils";
import { useAutosave } from "./hooks/useAutosave";
import { useCanvasWarnings, type IncompleteReason } from "./hooks/useCanvasWarnings";
import { useDownloads } from "./hooks/useDownloads";
import { useGitHubPublish } from "./hooks/useGitHubPublish";
import { useCustomBlocks } from "./hooks/useCustomBlocks";
import { useSiteActions } from "./hooks/useSiteActions";

/** The text for each reason in the incomplete block warning. */
const INCOMPLETE_KEYS: Record<IncompleteReason, UIKey> = {
  newsletter: "incompleteNewsletter",
  whatsapp: "incompleteWhatsApp",
  countdown: "incompleteCountdown",
};

/**
 * The top bar is drawn in place of Puck's header (overrides.header). Puck
 * sets up overrides once; the bar's current values are read from context,
 * otherwise a new override object on every render would make Puck set
 * itself up from scratch.
 */
const ToolbarContext = createContext<Parameters<typeof Toolbar>[0] | null>(null);

function KilnHeader() {
  const p = useContext(ToolbarContext);
  return p ? <Toolbar {...p} /> : <header className="h-14 border-b border-[#ececee] bg-white" />;
}

const OVERRIDES = { ...puckOverrides, header: KilnHeader };

/** An info notice closes by itself after this long. */
const INFO_MS = 6000;

/**
 * The editor. The page only puts the pieces together; behaviour lives in
 * the hooks:
 *
 *   hooks/useAutosave       saving, flushing on exit, ⌘S, second tab
 *   hooks/useSiteActions    loading, changes, open/new/reset site, import, pages
 *   hooks/useDownloads      JSON and project zip (Next.js or Astro)
 *   hooks/useGitHubPublish  the send to GitHub, kept when its panel closes
 *   hooks/useCanvasWarnings h1 count, dead links, empty forms, incomplete blocks
 */
export default function EditPage() {
  const lang = useLang();
  const replay = useReplayState();

  // The root lang is the site's language (on the server); the editor is in
  // its own interface language. The wrong language broke upper-casing
  // ("Yazı tipi" -> "YAZI TIPI").
  useEffect(() => {
    const root = document.documentElement;
    const prev = root.lang;
    root.lang = lang;
    return () => {
      root.lang = prev;
    };
  }, [lang]);
  /** The open panel on the right (at most one). */
  const [openPanel, setOpenPanel] = useState<PanelName | null>(null);
  // A dismissed "broken block" warning: must not come back for the same list.
  const [dismissedCorrupt, setDismissedCorrupt] = useState("");
  const [dismissedSuspended, setDismissedPending] = useState("");
  const [notice, setNoticeState] = useState<NoticeState>(null);
  const setNotice: SetNotice = useCallback(
    (n) => setNoticeState((prev) => pickNotice(prev, typeof n === "function" ? n(prev) : n)),
    [],
  );

  const record = useAutosave(lang, setNotice);
  const downloads = useDownloads(record.siteRef, lang, setNotice);
  // The send to GitHub lives here, not in its panel: it goes on, and its
  // result stays, when the panel closes.
  const githubPanelOpen = useRef(false);
  githubPanelOpen.current = openPanel === "github";
  const github = useGitHubPublish({
    lang,
    prepare: downloads.exportableSite,
    onSent: (sent) => void downloads.warnSetAside(sent),
    setNotice,
    panelOpen: githubPanelOpen,
  });
  const siteActions = useSiteActions({
    lang,
    setNotice,
    record,
    download: downloads.download,
  });
  const { site, reloadKey, activeSlug } = siteActions;

  // The labels are embedded in the config tree: it must be rebuilt when the
  // language changes. site may still be null here (first frame, before
  // localStorage is read); hooks cannot return early, so it falls back to
  // the default. On a bilingual site the blocks' fixed texts are in the
  // open page's language.
  const siteLang = site ? pageLang(activeSlug, site.meta) : "en";
  // The canvas is not set up until the custom blocks are compiled: their types on the page would not be recognised.
  const custom = useCustomBlocks(site?.custom, site?.id ?? null);
  // Types this editor does not have get a box on the canvas; without an entry
  // in the config their data would not show at all. Joined into a string so the
  // config is rebuilt only when the set changes.
  const foreignKey = site ? foreignTypes(site, Object.keys(blocks)).join("\n") : "";
  const config = useMemo(
    () =>
      createPuckConfig(
        lang,
        siteLang,
        { compiled: custom.compiled, failed: custom.failed, suspended: custom.suspended },
        foreignKey ? foreignKey.split("\n") : [],
      ),
    [lang, siteLang, custom.compiled, custom.failed, custom.suspended, foreignKey],
  );
  /** Default links per block type ("label\0address"): not counted as dead. */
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

  /** Only one panel is open; pressing the open one again closes it. */
  const togglePanel = (which: PanelName) => {
    setOpenPanel((v) => (v === which ? null : which));
    // Read when the list opens: a save may have added a version by itself meanwhile.
    if (which === "history") siteActions.refreshHistory();
  };
  const closePanel = () => setOpenPanel(null);

  // An info notice closes after a few seconds; errors and persistent ones
  // stay until the user closes them. "Version saved" used to linger through
  // later actions too.
  useEffect(() => {
    if (!notice || notice.kind !== "info" || notice.persistent) return;
    const t = setTimeout(() => setNotice((n) => (n === notice ? null : n)), INFO_MS);
    return () => clearTimeout(t);
  }, [notice, setNotice]);

  // Block data of the wrong type or incomplete (hand-edited JSON, or left
  // over from an old version) is repaired with the block's defaults;
  // otherwise the block crashed on a call like `.map`. Custom blocks'
  // defaults are unknown until they compile; those blocks are left alone
  // until then.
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

  // Puck edits one page at a time: the open one.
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

  /** Notices stacked at the bottom right: they don't push the layout. */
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
    ) : openPanel === "collections" ? (
      <CollectionsPanel
        collections={site.collections ?? []}
        altLang={secondLang(site.meta) ?? undefined}
        onChange={siteActions.handleCollections}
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
    ) : openPanel === "github" ? (
      <GitHubPanel
        key={site.id}
        lang={lang}
        siteId={site.id}
        siteTitle={site.meta.title}
        projectType={downloads.projectType}
        onProjectType={downloads.setProjectType}
        job={github.job}
        busy={github.busy}
        onSend={(request) => void github.send(request)}
        onDismiss={github.dismiss}
        onClose={closePanel}
      />
    ) : openPanel === "theme" ? (
      <ThemePanel tokens={site.tokens} onChange={siteActions.handleTokens} onClose={closePanel} />
    ) : null;

  return (
    // All eight fonts in the catalog are linked here so the preview switches
    // right away when the font changes in the theme panel. Landing/preview
    // don't do this.
    <div className={`${allFontVariables} kiln-editor relative h-dvh overflow-hidden`}>
      <ToolbarContext.Provider value={toolbar}>
        {/* While the custom blocks compile only the canvas waits; the panels
            (and the custom blocks panel's "saved" message) stay in place. */}
        {!custom.ready ? (
          <div className="flex h-full items-center justify-center text-sm text-[#71717a]">
            {ui(lang, "loading")}
          </div>
        ) : (
          <Puck
            key={reloadKey}
            config={config}
            data={data}
            // The page is pinned in this render; a change arriving late from the old
            // canvas cannot be written to another page (useSiteActions · handleChange).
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
        Panels open ON TOP of the canvas, not beside it. They used to add a
        column next to Puck: at 1440 px the canvas dropped from 58% to 23%,
        and on a phone 90 px were left. On desktop a drawer over the right
        sidebar, on a phone full screen.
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

import { createUsePuck } from "@puckeditor/core";
import { type ReactNode, useEffect, useRef } from "react";
import type { ProjectType } from "@/lib/export";
import { LANGS, type Lang, ui } from "@/lib/i18n";
import { setLang } from "@/lib/lang-store";
import { SaveIndicator, type SaveStatus } from "./SaveIndicator";
import { SiteSwitcher } from "./SiteSwitcher";
import {
  ArrowDownIcon,
  SettingsIcon,
  MoreIcon,
  LangIcon,
  HistoryIcon,
  UndoIcon,
  EyeIcon,
  DownloadIcon,
  CodeIcon,
  PlayIcon,
  RightPanelIcon,
  PagesIcon,
  ResetIcon,
  LeftPanelIcon,
  ThemeIcon,
  CheckIcon,
  RedoIcon,
  CollectionIcon,
  UploadIcon,
} from "./icons";
import { Menu, MenuSeparator, MenuHeading, MenuItem } from "./Menu";

const usePuck = createUsePuck();

/** Square button with a single icon. */
const iconButton =
  "h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#52525b] outline-none transition-colors hover:bg-[#f4f4f5] hover:text-[#18181b] focus-visible:ring-2 focus-visible:ring-[#6366f1] disabled:pointer-events-none disabled:opacity-35";

/** Panel button: an icon, with a label next to it on wide screens. Filled while open. */
function panelButtonClass(open: boolean) {
  return `inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-2.5 text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#6366f1] ${
    open ? "bg-[#eef2ff] text-[#4338ca]" : "text-[#52525b] hover:bg-[#f4f4f5] hover:text-[#18181b]"
  }`;
}

const secondaryButton =
  "h-9 shrink-0 items-center gap-2 rounded-lg border border-[#e4e4e7] bg-white px-2.5 text-[13px] font-medium text-[#18181b] outline-none transition-colors hover:border-[#d4d4d8] hover:bg-[#fafafa] focus-visible:ring-2 focus-visible:ring-[#6366f1] lg:px-3";

const primaryButton =
  "inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-[#18181b] px-3 text-[13px] font-medium text-white outline-none transition-colors hover:bg-[#27272a] focus-visible:ring-2 focus-visible:ring-[#6366f1] focus-visible:ring-offset-2 disabled:opacity-60";

export type PanelName = "pages" | "collections" | "custom" | "theme" | "meta" | "history" | "github";

/**
 * The editor's top bar. Drawn IN PLACE OF Puck's own header
 * (overrides.header): fourteen buttons used to not fit in Puck's tool
 * cell, "Preview" fell off screen at 1440 px, and labels wrapped onto four
 * lines and pushed the bar to 125 px.
 *
 * The layout is a single 56 px row:
 *   left    site switcher · page switcher
 *   middle  undo / redo · save state
 *   right   panels · More · Preview · Export
 *
 * On a narrow screen the panels go into the "More" menu; no button falls
 * off screen. It holds no state (except the file picker's ref).
 */
export function Toolbar({
  lang,
  site,
  saveStatus,
  lastSaved,
  busy,
  replayDisabled,
  openPanel,
  pages,
  activeSlug,
  previewHref,
  onSelectPage,
  onPanel,
  onOpenSite,
  onCreateSite,
  onRenameSite,
  onDeleteSite,
  onUpload,
  onDownloadProject,
  projectType,
  onDownloadJson,
  onReplay,
  onStartOver,
}: {
  lang: Lang;
  site: { id: string; title: string };
  saveStatus: SaveStatus;
  lastSaved: string | null;
  busy: boolean;
  replayDisabled: boolean;
  openPanel: PanelName | null;
  pages: { slug: string; title: string }[];
  activeSlug: string;
  /** Let the preview open the page being edited. */
  previewHref: string;
  onSelectPage: (slug: string) => void;
  onPanel: (panel: PanelName) => void;
  onOpenSite: (id: string) => void;
  onCreateSite: () => void;
  onRenameSite: (title: string) => void;
  onDeleteSite: (id: string) => boolean;
  onUpload: (file: File) => void;
  onDownloadProject: (kind: ProjectType) => void;
  /** The last downloaded project kind: shown checked in the menu. */
  projectType: ProjectType;
  onDownloadJson: () => void;
  onReplay: () => void;
  onStartOver: () => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const canUndo = usePuck((s) => s.history.hasPast);
  const canRedo = usePuck((s) => s.history.hasFuture);
  const back = usePuck((s) => s.history.back);
  const forward = usePuck((s) => s.history.forward);
  const dispatch = usePuck((s) => s.dispatch);
  const leftOpen = usePuck((s) => s.appState.ui.leftSideBarVisible);
  const rightOpen = usePuck((s) => s.appState.ui.rightSideBarVisible);

  /** The same as Puck's own button: on a narrow screen the other sidebar closes. */
  const sidebar = (side: "left" | "right") => {
    const wide = window.matchMedia?.("(min-width: 638px)").matches ?? true;
    const visible = side === "left" ? leftOpen : rightOpen;
    dispatch({
      type: "setUi",
      ui: {
        [`${side}SideBarVisible`]: !visible,
        ...(!wide ? { [side === "left" ? "rightSideBarVisible" : "leftSideBarVisible"]: false } : {}),
      },
    });
  };

  /*
    On a narrow screen (Puck's breakpoint is 638px) selecting a block did
    not open the fields: after selecting you had to press "Settings" at the
    bottom separately. When the selection changes the fields panel opens by
    itself; on a wide screen the fields are already on the right.
  */
  const selectedId = usePuck((s) => (s.selectedItem?.props as { id?: string } | undefined)?.id ?? null);
  useEffect(() => {
    if (!selectedId) return;
    if (window.matchMedia?.("(min-width: 638px)").matches ?? true) return;
    dispatch({ type: "setUi", ui: { plugin: { current: "fields" }, leftSideBarVisible: true } });
  }, [selectedId, dispatch]);

  /*
    Puck's history undoes interface state along with content: when the
    first change was undone the block selection went too, and on a phone
    the bottom panel went from the settings back to the block list. If the
    undone block is still on the page, the selection is set up again; the
    place being edited is not lost.
  */
  const keepSelection = useRef<string | null>(null);
  const getSelector = usePuck((s) => s.getSelectorForId);
  const data = usePuck((s) => s.appState.data);
  const historyStep = (step: () => void) => {
    keepSelection.current = selectedId;
    step();
  };
  useEffect(() => {
    const id = keepSelection.current;
    if (!id) return;
    keepSelection.current = null;
    if (id === selectedId) return;
    const selector = getSelector(id);
    if (selector) dispatch({ type: "setUi", ui: { itemSelector: selector } });
  }, [data, selectedId, getSelector, dispatch]);

  const activePage = pages.find((p) => p.slug === activeSlug);

  const panels: { name: PanelName; label: string; icon: ReactNode; wideLabel: boolean }[] = [
    { name: "pages", label: ui(lang, "pages"), icon: <PagesIcon />, wideLabel: true },
    { name: "collections", label: ui(lang, "collections"), icon: <CollectionIcon />, wideLabel: false },
    { name: "theme", label: ui(lang, "theme"), icon: <ThemeIcon />, wideLabel: true },
    { name: "meta", label: ui(lang, "pageInfo"), icon: <SettingsIcon />, wideLabel: false },
    { name: "history", label: ui(lang, "history"), icon: <HistoryIcon />, wideLabel: false },
    { name: "custom", label: ui(lang, "customBlocks"), icon: <CodeIcon />, wideLabel: false },
  ];

  return (
    <header className="kiln-top-bar flex h-14 w-full min-w-0 items-center gap-1 border-b border-[#ececee] bg-white px-2 sm:gap-1.5 sm:px-3">
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json,application/zip,.zip"
        className="hidden"
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          // The input is reset so the same file can be picked again.
          e.currentTarget.value = "";
          if (file) onUpload(file);
        }}
      />

      {/* ---------------------------------------------------------- sol */}
      <button
        type="button"
        className={`${iconButton} hidden sm:inline-flex`}
        aria-label={ui(lang, "edToggleLeft")}
        title={ui(lang, "edToggleLeft")}
        aria-pressed={leftOpen}
        onClick={() => sidebar("left")}
      >
        <LeftPanelIcon />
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
        label={ui(lang, "pageCurrent")}
        align="left"
        width={300}
        triggerClassName="group flex h-9 min-w-0 max-w-[200px] shrink items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-[#3f3f46] outline-none hover:bg-[#f4f4f5] focus-visible:ring-2 focus-visible:ring-[#6366f1]"
        trigger={
          <>
            <PagesIcon size={15} className="shrink-0 text-[#a1a1aa]" />
            <span className="min-w-0 truncate">{activePage?.title || ui(lang, "pageHome")}</span>
            <ArrowDownIcon size={14} className="shrink-0 text-[#a1a1aa] group-hover:text-[#52525b]" />
          </>
        }
      >
        {(close) => (
          <>
            <MenuHeading>{ui(lang, "edPagesHead")}</MenuHeading>
            <div className="max-h-[320px] overflow-y-auto">
              {pages.map((p) => (
                <MenuItem
                  key={p.slug || "/"}
                  role="menuitemradio"
                  selected={p.slug === activeSlug}
                  icon={
                    <span className="flex w-4 text-[#4f46e5]">{p.slug === activeSlug ? <CheckIcon size={15} /> : null}</span>
                  }
                  hint={`/${p.slug}`}
                  onClick={() => {
                    close();
                    if (p.slug !== activeSlug) onSelectPage(p.slug);
                  }}
                >
                  {p.title}
                </MenuItem>
              ))}
            </div>
            <MenuSeparator />
            <MenuItem
              icon={<PagesIcon />}
              onClick={() => {
                close();
                if (openPanel !== "pages") onPanel("pages");
              }}
            >
              {ui(lang, "edManagePages")}
            </MenuItem>
          </>
        )}
      </Menu>

      {/* --------------------------------------------------------- orta */}
      <div className="flex min-w-0 flex-1 items-center justify-center gap-0.5">
        <button
          type="button"
          className={`${iconButton} hidden md:inline-flex`}
          aria-label={ui(lang, "edUndo")}
          title={`${ui(lang, "edUndo")} (⌘Z)`}
          disabled={!canUndo}
          onClick={() => historyStep(back)}
        >
          <UndoIcon />
        </button>
        <button
          type="button"
          className={`${iconButton} hidden md:inline-flex`}
          aria-label={ui(lang, "edRedo")}
          title={`${ui(lang, "edRedo")} (⇧⌘Z)`}
          disabled={!canRedo}
          onClick={() => historyStep(forward)}
        >
          <RedoIcon />
        </button>
        <span className="ml-1 hidden min-w-0 md:inline-flex">
          <SaveIndicator status={saveStatus} lastSaved={lastSaved} lang={lang} />
        </span>
      </div>

      {/* ---------------------------------------------------------- right */}
      <div className="hidden items-center gap-0.5 md:flex">
        {panels.map((p) => (
          <button
            key={p.name}
            type="button"
            className={panelButtonClass(openPanel === p.name)}
            aria-label={p.label}
            title={p.label}
            aria-pressed={openPanel === p.name}
            onClick={() => onPanel(p.name)}
          >
            {p.icon}
            <span className={p.wideLabel ? "hidden xl:inline" : "hidden min-[1600px]:inline"}>{p.label}</span>
          </button>
        ))}
      </div>

      <Menu label={ui(lang, "edMore")} triggerClassName={`${iconButton} inline-flex`} width={250} trigger={<MoreIcon />}>
        {(close) => (
          <>
            {/* On a narrow screen undo, the panels and preview are here. Undo does
                not close the menu: so several steps can be undone in a row. */}
            <div className="md:hidden">
              <MenuItem icon={<UndoIcon />} disabled={!canUndo} onClick={() => historyStep(back)}>
                {ui(lang, "edUndo")}
              </MenuItem>
              <MenuItem icon={<RedoIcon />} disabled={!canRedo} onClick={() => historyStep(forward)}>
                {ui(lang, "edRedo")}
              </MenuItem>
              <MenuSeparator />
              {panels.map((p) => (
                <MenuItem
                  key={p.name}
                  icon={p.icon}
                  selected={openPanel === p.name}
                  onClick={() => {
                    close();
                    onPanel(p.name);
                  }}
                >
                  {p.label}
                </MenuItem>
              ))}
              <MenuItem
                icon={<EyeIcon />}
                onClick={() => {
                  close();
                  window.open(previewHref, "_blank", "noreferrer");
                }}
              >
                {ui(lang, "preview")}
              </MenuItem>
              <MenuSeparator />
            </div>
            <MenuItem
              icon={<PlayIcon />}
              disabled={!replayDisabled}
              onClick={() => {
                close();
                onReplay();
              }}
            >
              {ui(lang, "playAnimationShort")}
            </MenuItem>
            <MenuSeparator />
            <MenuHeading>{ui(lang, "edEditorLang")}</MenuHeading>
            {LANGS.map((l) => (
              <MenuItem
                key={l}
                role="menuitemradio"
                selected={l === lang}
                icon={l === lang ? <CheckIcon /> : <LangIcon />}
                onClick={() => {
                  close();
                  setLang(l);
                }}
              >
                {l === "tr" ? "Türkçe" : "English"}
              </MenuItem>
            ))}
            <MenuSeparator />
            <MenuItem
              icon={<ResetIcon />}
              danger
              onClick={() => {
                close();
                onStartOver();
              }}
            >
              {ui(lang, "startOver")}
            </MenuItem>
          </>
        )}
      </Menu>

      <a
        className={`${secondaryButton} hidden md:inline-flex`}
        href={previewHref}
        target="_blank"
        rel="noreferrer"
        aria-label={ui(lang, "preview")}
        title={ui(lang, "preview")}
      >
        <EyeIcon />
        <span className="hidden lg:inline">{ui(lang, "preview")}</span>
      </a>

      <Menu
        label={ui(lang, "edExport")}
        triggerClassName={primaryButton}
        width={260}
        trigger={
          <>
            <DownloadIcon />
            <span className="hidden sm:inline">{busy ? "…" : ui(lang, "edExport")}</span>
          </>
        }
      >
        {(close) => (
          <>
            <MenuHeading>{ui(lang, "edExportHead")}</MenuHeading>
            {(["next", "astro"] as const).map((kind) => (
              <MenuItem
                key={kind}
                disabled={busy}
                icon={<DownloadIcon />}
                hint={projectType === kind ? "✓ .zip" : ".zip"}
                onClick={() => {
                  close();
                  onDownloadProject(kind);
                }}
              >
                {ui(lang, kind === "next" ? "edExportNext" : "edExportAstro")}
              </MenuItem>
            ))}
            <MenuSeparator />
            <MenuHeading>{ui(lang, "edPublishHead")}</MenuHeading>
            <MenuItem
              disabled={busy}
              icon={<UploadIcon />}
              onClick={() => {
                close();
                if (openPanel !== "github") onPanel("github");
              }}
            >
              {ui(lang, "edGitHub")}
            </MenuItem>
            <MenuSeparator />
            <MenuHeading>{ui(lang, "edBackupHead")}</MenuHeading>
            <MenuItem
              icon={<DownloadIcon />}
              hint=".json"
              onClick={() => {
                close();
                onDownloadJson();
              }}
            >
              {ui(lang, "downloadJson")}
            </MenuItem>
          </>
        )}
      </Menu>

      <button
        type="button"
        className={`${iconButton} hidden sm:inline-flex`}
        aria-label={ui(lang, "edToggleRight")}
        title={ui(lang, "edToggleRight")}
        aria-pressed={rightOpen}
        onClick={() => sidebar("right")}
      >
        <RightPanelIcon />
      </button>
    </header>
  );
}

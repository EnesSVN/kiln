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
import { COLLECTION_LIMIT } from "@/lib/collections-core.mjs";
import { TITLE_LIMIT, truncateText, parseSite } from "@/lib/schema";
import { type Repair, isNewerSite, repairSite } from "@/lib/site-repair";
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
import type { Collection, Meta, Page, Site, Tokens } from "@/lib/types";
import { puckDataToSite } from "@/puck/adapter";
import { languageSwitchConfig } from "@/puck/language-switch.config";
import { versionTime } from "../HistoryPanel";
import { DEMOS, type SetNotice, emptySite, errorMessage } from "../edit-utils";
import { newId } from "@/lib/id";

/** The delay before observers see the current site after a canvas change. */
export const UPDATE_DELAY_MS = 300;

type AutosaveApi = {
  siteRef: MutableRefObject<Site | null>;
  save: (s: Site) => boolean;
  /** Writes the pending save; false if it could not be written. */
  flush: () => boolean;
  /** Drops the pending save without writing it. */
  cancelled: () => void;
  scheduleSave: (s: Site) => void;
  setSaveStatus: (d: "clean") => void;
};

/** The first few names of a long list, with the number of the rest. */
function shortList(items: string[], shown = 8): string {
  const head = items.slice(0, shown).join(", ");
  return items.length > shown ? `${head}, +${items.length - shown}` : head;
}

/**
 * An entry as the notice names it, with its collection, so two "intro"
 * entries of two collections can be told apart: "content/collections/
 * team/anna.json" -> "team/anna.json", "site.json › team/anna" -> "team/anna".
 */
function entryName(path: string): string {
  return path.replace(/^content\/collections\//, "").replace(/^site\.json › /, "");
}

/**
 * Everything about the site itself: loading on open, changes from Puck,
 * theme and site info, opening/new/renaming a site, reset, loading a demo
 * or a file, adding/deleting/selecting pages.
 *
 * Puck edits ONE page at a time (activeSlug). When the page changes, the
 * canvas is set up again with that page's blocks (reloadKey).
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
   * The CURRENT site, including edits on the canvas, for observers (the
   * dead-link warning, the custom block usage count).
   *
   * `site` is the data Puck is set up with: it is not updated on every
   * canvas change, or Puck would race its own state. Observers looked at it
   * and went stale: a custom block just added showed as "not on any page",
   * and the dead-link warning still counted a link that had been fixed. This
   * copy is updated shortly after canvas changes.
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
  // To set Puck up again with new data on import.
  const [reloadKey, setReloadKey] = useState(0);
  const [activeSlug, setActiveSlug] = useState(HOME_PAGE);
  const lockedList = useLockedIds();

  /** The only page of an empty site: an empty home page. */
  const emptyPages = useCallback(
    (): Page[] => [{ slug: HOME_PAGE, title: ui(lang, "pageHome"), nodes: [] }],
    [lang],
  );

  /**
   * The site changed; set the canvas up again. The common end of page
   * operations: ref, state, open page, the link field's page list and an
   * immediate save (adding or deleting a page is not a change to leave
   * waiting).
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
   * The block data was repaired (lib/block-repair.ts): save it so the
   * preview and the downloaded project see the repaired data too. The canvas
   * is not set up again; it is already drawn with the repaired data.
   */
  const saveRepair = useCallback(
    (s: Site) => {
      siteRef.current = s;
      setSite(s);
      save(s);
    },
    [save, siteRef],
  );

  /** Puts the site into the editor: ref, theme, locks, canvas. */
  const place = useCallback(
    (s: Site) => {
      siteRef.current = s;
      // Panels have NO SEPARATE meta/tokens copy. They had one and it caused this
      // bug: "Start from scratch" cleared the site object but did not touch the
      // panel's copy; when the user changed the title, the panel wrote the old
      // client's business name, phone, address and coordinates back.
      setThemeTokens(s.tokens);
      setLocked(s.locked);
      setSite(s);
      // Another site always opens on its home page.
      setActiveSlug(HOME_PAGE);
      setPages(s, HOME_PAGE);
      setReloadKey((k) => k + 1);
    },
    [siteRef],
  );

  /** Say so if an image in the record could not be found (site data may have been cleared). */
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
   * Before switching to another site, the pending save is written to disk.
   * If it cannot be written (quota full), the switch must not silently throw
   * away the latest changes: the user is asked, and if they say "no" the
   * open site stays as it is.
   */
  const saveBeforeLeave = useCallback(
    () => flush() || window.confirm(ui(lang, "unsavedLeaveConfirm")),
    [flush, lang],
  );

  /** The repair list, short enough to show in the strip. */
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
   * The unreadable record strip: the same on open and for a broken site
   * opened from the menu. A broken site is repaired with "Repair and open"
   * and saved under the same id; unreadable storage can only be downloaded
   * as it is.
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
      // A record saved by a newer editor is not broken: no repair is offered.
      if (isNewerSite(corrupt.raw)) {
        setNotice({ kind: "error", title: ui(lang, "importNewer"), action: downloadAction });
        return;
      }
      const repair = async () => {
        const repairedSite = repairSite(corrupt.raw);
        if (!repairedSite) {
          // A record from a newer editor is not broken; say so instead of "could not be repaired".
          const newer = isNewerSite(corrupt.raw);
          setNotice({ kind: "error", title: ui(lang, newer ? "importNewer" : "repairFailed"), action: downloadAction });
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
    // localStorage exists only on the client; it must be read after the first render.
    let cancelled = false;
    const saved = loadSite();
    /*
      A record that does not pass the schema DOES NOT FAIL SILENTLY.

      It used to: a title over 60 characters made the site unreadable, the
      editor opened the demo, and the user thought they had lost their page —
      while the bytes were still in storage. The strip both says what is broken
      and lets the raw record be downloaded as JSON; that is the only way to
      recover it.
      */
    const corrupt = corruptRecord();
    if (corrupt) showCorruptBanner(corrupt);

    void (async () => {
      // In the record, images are kept as IndexedDB references; they are brought
      // back before going onto the canvas (lib/image-store.ts).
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
      // Move embedded images from old records into storage, delete unused ones.
      void imageMaintenance();
    })();

    return () => {
      cancelled = true;
    };
    // Only on open: the site must not reload when the language changes.
  }, []);

  /**
   * A change from Puck. The page comes from the render that set Puck up
   * (page.tsx): a change arriving late from the old canvas while switching
   * pages must not be written over the new page.
   */
  const handleChange = useCallback(
    (data: Data, slug: string) => {
      const base = siteRef.current;
      if (!base) return;
      const next = puckDataToSite(data, base, slug);
      // The lock list is editor state; it is written to the site object here so
      // it goes to browser storage. It is removed again during export.
      const locks = lockedIds();
      next.locked = locks.length ? locks : undefined;
      scheduleSave(next);
      // If a new section id was given on this page, let the link fields see it.
      setPages(next, slug);
      if (updateTimer.current) clearTimeout(updateTimer.current);
      updateTimer.current = setTimeout(() => {
        updateTimer.current = null;
        setCurrentSite(siteRef.current);
      }, UPDATE_DELAY_MS);
    },
    [scheduleSave, siteRef],
  );

  /** Theme change: canvas right away, save delayed. Content is NOT TOUCHED. */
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

  /**
   * Collections live on the site, not on a page: the canvas is not set up
   * again, only the pages store is refreshed so collection lists redraw.
   */
  const handleCollections = useCallback(
    (next: Collection[]) => {
      const base = siteRef.current;
      if (!base) return;
      const current = { ...base, collections: next.length ? next : undefined };
      siteRef.current = current;
      setSite(current);
      setPages(current, activeSlug);
      scheduleSave(current);
    },
    [activeSlug, scheduleSave, siteRef],
  );

  // A lock change does not fire Puck's onChange; we save separately.
  useEffect(() => {
    const s = siteRef.current;
    if (!s) return;
    const updated = lockedList.length ? lockedList : undefined;
    if (JSON.stringify(s.locked ?? null) === JSON.stringify(updated ?? null)) return;
    scheduleSave({ ...s, locked: updated });
  }, [lockedList, scheduleSave, siteRef]);

  /** Start from scratch — asks for confirmation (E2). */
  const reset = useCallback(() => {
    const base = siteRef.current;
    if (!base) return;
    // The reset site takes the interface's language (like a new client, a new
    // site). If the language will change, the confirmation text says so too: a
    // site deliberately set up in English must not silently turn Turkish in a
    // Turkish interface.
    const langChanges = base.meta.lang !== lang;
    const confirmText = langChanges
      ? `${ui(lang, "startOverConfirm")}\n\n${ui(lang, "startOverLang")}`
      : ui(lang, "startOverConfirm");
    if (!window.confirm(confirmText)) return;
    // Keep everything deleted in the history: the last automatic version may be newer than ten minutes.
    if (flush()) takeVersion(base.id, "reset");

    /**
     * The page info is cleared too.
     *
     * Before, only the blocks were deleted: the page opened for a new client
     * kept carrying the old client's title, phone, address and JSON-LD
     * coordinates. The theme deliberately STAYS — the user does not want to
     * redo their colour/font choices.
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
      // The custom blocks go too: the confirmation text said "every page and
      // block is deleted", but code blocks stayed.
      custom: undefined,
      // And the collections, with their entries: they are content.
      collections: undefined,
    };
    setLocked(undefined);
    apply(empty, HOME_PAGE);
    setNotice({
      kind: "info",
      title: ui(lang, "clearedTitle"),
      detail: ui(lang, "clearedBody"),
    });
  }, [emptyPages, flush, lang, setNotice, siteRef, apply]);

  /** Open a saved site. The pending save is written to disk first. */
  const openSiteById = useCallback(
    async (id: string) => {
      if (!saveBeforeLeave()) return;
      const opened = openSite(id);
      if (!opened) {
        // When a broken site is opened from the menu, the same strip as on open:
        // what is broken, repairing and downloading. If it is not broken, the site
        // no longer exists (deleted in another tab); it used to say "the JSON does
        // not match the schema".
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

  /** An empty site — inherits the current theme, gets its own id. */
  const newSite = useCallback(() => {
    if (!saveBeforeLeave()) return;
    const base = siteRef.current;
    if (!base) return;
    const updated: Site = {
      ...base,
      id: newId(),
      /*
        The language comes from the INTERFACE language, it is not inherited.

        It used to be inherited: every new site opened in the English interface
        was born with lang="tr" because the seed demo was Turkish — Turkish
        <html lang>, Turkish aria labels, a Turkish placeholder in the output.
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
      // The theme is inherited; the previous client's code blocks and
      // collections are not.
      custom: undefined,
      collections: undefined,
    };
    // The lock list is in a separate store: if not cleared, the old site's ids
    // were written to the new site's record with the first change.
    setLocked(undefined);
    apply(updated, HOME_PAGE);
  }, [emptyPages, saveBeforeLeave, lang, siteRef, apply]);

  /**
   * Delete the site. If it is the open site, the pending save is DROPPED (if
   * written, the deleted site would come back to life) and we switch to the
   * first remaining site or a new empty site. If it cannot be deleted, the
   * site stays put and the user is told; it used to count as deleted and
   * switch to another site.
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
      // The name comes from the browser's prompt, which has no length limit.
      // A name over the schema's limit took the site down on the next open.
      const title = truncateText(raw.trim(), TITLE_LIMIT);
      if (!base || !title) return;
      const updated: Site = { ...base, meta: { ...base.meta, title: title } };
      siteRef.current = updated;
      setSite(updated);
      save(updated);
    },
    [save, siteRef],
  );

  /** The "load demo" buttons on the empty canvas connect here. */
  const loadDemo = useCallback(
    (id: string) => {
      const raw = DEMOS[id];
      if (!raw || !saveBeforeLeave()) return;
      const parsed = parseSite(raw);
      // A new id: the demo becomes the user's own record and they can write over it.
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
   * Open a JSON or zip: the studio's "Download JSON" file, the downloaded
   * project's content/site.json (content/page.json in old projects) or the
   * whole project zip (lib/import-site.ts). From a zip the images come back
   * too; when only the JSON is opened, the number of missing images is
   * reported.
   */
  const upload = useCallback(
    async (file: File) => {
      if (!saveBeforeLeave()) return;
      try {
        const result = await siteFromFile(file);
        /*
          A recovery JSON (or a JSON downloaded from this browser) may carry the
          images as "kiln-img:" references. They were put on the canvas without
          being resolved: the images looked broken until the page was reloaded.
        */
        const { site: parsed, missing: missingRefs } = await loadImages(result.site);
        // Custom blocks are code: if the file came from someone else, opening it
        // runs that code in this browser. Let the user open it knowingly.
        const customNames = (parsed.custom ?? []).map((b) => b.name);
        if (customNames.length && !window.confirm(ui(lang, "customImportConfirm", { names: customNames.join(", ") }))) {
          return;
        }
        place(parsed);
        save(parsed);
        const detail = [
          parsed.pages.length > 1 ? ui(lang, "loadedPages", { count: parsed.pages.length }) : null,
          // Shared blocks (menu, footer) must not be counted once per page.
          ui(lang, "loadedBody", { count: new Set(allNodes(parsed).map((n) => n.id)).size }),
          result.embeddedCount ? ui(lang, "importImages", { count: result.embeddedCount }) : null,
          result.clone ? ui(lang, "importCopy") : null,
          result.repairs.length
            ? ui(lang, "importRepaired", {
                count: result.repairs.length,
                list: repairSummary(result.repairs),
              })
            : null,
          result.foreign.length
            ? ui(lang, "importForeign", { count: result.foreign.length, types: result.foreign.join(", ") })
            : null,
          result.entriesOnlyInZip.length
            ? ui(lang, "importEntriesOnlyInZip", {
                count: result.entriesOnlyInZip.length,
                list: shortList(result.entriesOnlyInZip),
              })
            : null,
          result.postsOnlyInZip ? ui(lang, "importPostsOnlyInZip") : null,
          result.unknownCollections.length
            ? ui(lang, "importUnknownCollections", { count: result.unknownCollections.length, list: shortList(result.unknownCollections) })
            : null,
          result.brokenEntries.length
            ? ui(lang, "importBrokenEntries", {
                count: result.brokenEntries.length,
                list: shortList(result.brokenEntries.map((b) => entryName(b.path))),
              })
            : null,
          result.overLimit.length
            ? ui(lang, "importOverLimit", {
                count: result.overLimit.length,
                collections: COLLECTION_LIMIT.collections,
                fields: COLLECTION_LIMIT.fields,
                limit: COLLECTION_LIMIT.entries,
                list: shortList(result.overLimit.map(entryName)),
              })
            : null,
          result.renamedEntries.length
            ? ui(lang, "importRenamedEntries", {
                count: result.renamedEntries.length,
                list: shortList(result.renamedEntries.map((r) => `${entryName(r.path)} → ${r.slug}`)),
              })
            : null,
          result.leftBehind === null ? ui(lang, "importNotCompared") : null,
          result.leftBehind?.changed.length
            ? ui(lang, result.olderVersion ? "importOlderFiles" : "importLeftBehind", {
                count: result.leftBehind.changed.length,
                list: shortList(result.leftBehind.changed),
              })
            : null,
          result.leftBehind?.added.length
            ? ui(lang, "importAddedFiles", {
                count: result.leftBehind.added.length,
                list: shortList(result.leftBehind.added),
              })
            : null,
        ]
          .filter(Boolean)
          .join(" · ");
        // Anything that changed the site as it came in keeps the notice open.
        const incomplete =
          result.repairs.length > 0 ||
          result.renamedEntries.length > 0 ||
          result.unknownCollections.length > 0 ||
          result.foreign.length > 0 ||
          result.overLimit.length > 0 ||
          result.brokenEntries.length > 0 ||
          result.entriesOnlyInZip.length > 0 ||
          result.postsOnlyInZip ||
          result.leftBehind === null || result.leftBehind.changed.length + result.leftBehind.added.length > 0;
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
                  // A warning stays until it is closed.
                  kind: incomplete ? "warn" : "info",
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

  /** Edit another page. The pending change is in siteRef; it is not lost. */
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

  /** Adds a new page and opens it. Throws if the address has a problem; the panel checks beforehand. */
  const addPageAction = useCallback(
    (updated: NewPage) => {
      const s = siteRef.current;
      if (!s) return;
      apply(addPage(s, updated), updated.slug);
    },
    [siteRef, apply],
  );

  /** Name, address, description or search settings. When the address changes, the links to it change too. */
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

  /** Deletes the page; if the open page was deleted, goes back to the home page. The panel asks for confirmation. */
  const deletePageAction = useCallback(
    (slug: string) => {
      const s = siteRef.current;
      if (!s || slug === HOME_PAGE) return;
      if (flush()) takeVersion(s.id, "delete");
      // If the open page was deleted, go back to its own language's home page.
      apply(deletePage(s, slug).site, activeSlug === slug ? langHomePage(slug, s.meta) : activeSlug);
    },
    [activeSlug, flush, siteRef, apply],
  );

  /**
   * The second language (lib/pages.ts · addSecondLang). The language switch
   * block is added under the menu on the pages in the site's language, and
   * the second language's home page opens as a copy of the primary one; the
   * editor switches to that page so the user can start translating.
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
            key === "altLangInvalid" || key === "altLangExists" || key === "altLangTaken" || key === "altLangTakenByEntries"
              ? ui(lang, key)
              : errorMessage(err),
        });
      }
    },
    [lang, setNotice, siteRef, apply],
  );

  /** Removes the second language and all its pages. The panel asks for confirmation; a version is taken first. */
  const disableSecondLang = useCallback(() => {
    const s = siteRef.current;
    if (!s) return;
    if (flush()) takeVersion(s.id, "delete");
    const code = secondLang(s.meta);
    apply(removeSecondLang(s), isInSecondLang(activeSlug, code) ? HOME_PAGE : activeSlug);
  }, [activeSlug, flush, siteRef, apply]);

  /** Opens the page's version in the second language (switches to it if it exists) and starts editing it. */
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
   * Saves a custom block. oldName: the previous name of the block edited in
   * the panel; if the name changed, the blocks on the pages move to the new
   * name. The panel does the checking (source that does not compile never
   * gets here).
   */
  const saveCustom = useCallback(
    (source: string, oldName?: string) => {
      const s = siteRef.current;
      if (!s) return;
      apply(writeCustomBlock(s, source, oldName) as Site, activeSlug);
    },
    [activeSlug, siteRef, apply],
  );

  /** Deletes a custom block and all its uses. The panel asks for confirmation. */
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
   * Version history (lib/storage.ts). The list is reread when the panel
   * opens and after every action; it is not kept around, since a save can
   * add a version by itself.
   */
  const [history, setHistory] = useState<VersionSummary[]>([]);
  const refreshHistory = useCallback(() => {
    const id = siteRef.current?.id;
    setHistory(id ? listVersions(id) : []);
  }, [siteRef]);

  /** Keep the current state as a named version. The pending change is written first. */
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
   * Go back to a version. The current state is added to the history first:
   * going back can be undone too. If it cannot be added to the history
   * (quota), we don't go back; otherwise the latest state would be nowhere.
   * If the open page also exists in the version, it stays open.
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

  /** Delete a version from the history; asks, since it cannot be undone. */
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
    handleCollections,
    reset,
    removeSite,
    openSiteById,
    newSite,
    rename,
    upload,
  };
}

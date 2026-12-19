import { useCallback, useEffect, useRef, useState } from "react";
import { type Lang, ui } from "@/lib/i18n";
import { SITES_STORAGE_KEY, onBackgroundSave, saveSite, siteChanged } from "@/lib/storage";
import type { Site } from "@/lib/types";
import type { SaveStatus } from "../SaveIndicator";
import { type NoticeState, SAVE_DEBOUNCE_MS, type SetNotice } from "../edit-utils";

/**
 * Autosave: delayed writes, flushing on exit, ⌘S, the second-tab warning
 * and the background save that comes when images are written to storage.
 *
 * The current site is kept in `siteRef`: calling setState on every
 * keystroke would race Puck against its own state. The page and the other
 * hooks read and write the same ref.
 */
export function useAutosave(lang: Lang, setNotice: SetNotice) {
  const siteRef = useRef<Site | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** "clean" = everything is saved · "dirty" = there are pending changes */
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("clean");
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const [secondTab, setSecondTab] = useState(false);
  /**
   * The save error strip we showed. When a later save succeeds, ONLY this
   * strip is removed: a flag used to be kept, and the background save
   * deleted an unrelated message that had arrived in the meantime
   * (including the recovery strip).
   */
  const errorBanner = useRef<NoticeState>(null);
  const removeErrorBanner = useCallback(() => {
    const banner = errorBanner.current;
    if (!banner) return;
    errorBanner.current = null;
    setNotice((prev) => (prev === banner ? null : prev));
  }, [setNotice]);
  /**
   * Whether there are changes not written to disk. Kept apart from the
   * timer: when a save hits the quota the timer has already been reset, but
   * the change is still unwritten. Flush used to look only at the timer, so
   * in that case ⌘S, the exit save and switching sites wrote nothing.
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
   * Save + show a failure.
   *
   * saveSite used to swallow it silently: when the quota was full the user
   * kept typing and nothing was saved. Since image uploads arrived, filling
   * the quota is much easier.
   */
  const save = useCallback(
    (s: Site) => {
      // The pending delayed save is now stale: this save is newer. If it was not
      // stopped, it wrote the old site half a second later and wiped this one
      // (adding a block and then a page right away lost the new page).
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
          // An info message that comes right after, like "Loaded", must not overwrite this.
          persistent: true,
        };
        errorBanner.current = banner;
        setNotice(banner);
        return false;
      }
      pending.current = false;
      // The earlier save error no longer applies (e.g. retried with ⌘S).
      removeErrorBanner();
      markSaved();
      return true;
    },
    [removeErrorBanner, markSaved, lang, setNotice],
  );

  /**
   * When an image is written to IndexedDB, the record gets shorter and is
   * written again (lib/storage.ts). If the first save hit the quota, this
   * second save usually goes through: remove the error strip, fix the
   * indicator.
   */
  useEffect(
    () =>
      onBackgroundSave((id, result) => {
        if (id !== siteRef.current?.id) return;
        if (result.ok) {
          removeErrorBanner();
          // The background save writes the latest version given: unless a newer
          // change is pending, everything is on disk.
          if (!timer.current) {
            pending.current = false;
            markSaved();
          }
        }
      }),
    [removeErrorBanner, markSaved],
  );

  /**
   * Write the pending save to disk.
   *
   * React's unmount cleanup DOES NOT RUN WHEN THE TAB CLOSES; left on its
   * own, everything in the 500 ms debounce window was lost. The
   * beforeunload + visibilitychange pair catches the real exit (mobile
   * browsers may never fire beforeunload; the tab being hidden is the only
   * reliable signal there).
   *
   * True if there was nothing to write or it was written, false if the save failed.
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
   * Drop the pending save WITHOUT WRITING it. While the open site is being
   * deleted: the pending timer wrote the deleted site again half a second
   * later and the site came back in the list.
   */
  const cancelled = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    pending.current = false;
  }, []);

  /** ⌘S / Ctrl+S — our save instead of the browser's "save page" dialog. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        flush();
      }
    };
    window.addEventListener("keydown", onKey);

    /*
      The canvas is an iframe: ⌘S pressed while typing inside it never reached
      the top window, and the browser's "save page" dialog opened. The same
      listener is attached to every canvas iframe (even when it reloads).
      */
    const attached = new Set<Window>();
    const attach = (f: HTMLIFrameElement) => {
      const w = f.contentWindow;
      if (!w || attached.has(w)) return;
      try {
        w.addEventListener("keydown", onKey);
        attached.add(w);
      } catch {
        // An iframe from another origin: left alone.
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
          // The window may have been closed.
        }
      });
    };
  }, [flush]);

  /**
   * Second tab. Two /edit pages write to the same browser storage and the
   * last one to save wins — silent data loss. The storage event fires ONLY
   * from other tabs, not when we write ourselves.
   */
  useEffect(() => {
    const other = (e: StorageEvent) => {
      if (e.key !== SITES_STORAGE_KEY) return;
      // If the other tab is editing a different site there is no conflict: every
      // save rereads storage and writes only its own site.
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

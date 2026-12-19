import { useCallback, useEffect, useMemo, useState } from "react";
import { blocks } from "@/blocks";
import { type CompiledBlock, customBlockCss, compileCustomBlocks } from "@/lib/custom-block";
import { setCustomCss } from "@/lib/custom-store";
import type { CustomBlock } from "@/lib/types";

export type CustomState = {
  /** Have the site's custom blocks been compiled? The canvas is not set up until they are. */
  ready: boolean;
  compiled: CompiledBlock[];
  /** Names of the ones that failed to compile (they stay as placeholders on the canvas). */
  failed: string[];
  /**
   * Names of blocks not drawn on a safe start (placeholders on the canvas).
   * If not empty, `render` draws them anyway.
   */
  suspended: string[];
  render: () => void;
};

const EMPTY: CustomBlock[] = [];
const EMPTY_COMPILED: CompiledBlock[] = [];
const EMPTY_NAMES: string[] = [];

/**
 * Safe start. If a custom block's code loops forever while drawing, the tab
 * freezes; the error boundary cannot catch that (nothing is thrown). And
 * since the saved record carries that block, the editor froze again on
 * EVERY open.
 *
 * A marker is written before the canvas is set up with the custom blocks;
 * it is removed once the canvas has stayed up for a few seconds (or the
 * tab closes normally). If the marker is still there on open, the previous
 * open did not finish: the blocks are not drawn, and the user is offered a
 * "draw them anyway" option.
 */
const markerKey = (siteId: string) => `kiln:ozel-cizim:${siteId}`;
export const MARKER_TTL_MS = 4000;

function readMarker(siteId: string): boolean {
  try {
    return localStorage.getItem(markerKey(siteId)) !== null;
  } catch {
    return false;
  }
}

function writeMarker(siteId: string, present: boolean) {
  try {
    if (present) localStorage.setItem(markerKey(siteId), String(Date.now()));
    else localStorage.removeItem(markerKey(siteId));
  } catch {
    // If storage is off there is no safe start either; the editor works as before.
  }
}

/**
 * Compiles the site's custom blocks (lib/custom-block.ts) and sets up the
 * canvas CSS. It does not compile again unless the list changes (the same
 * array); compile results are already cached by source.
 *
 * On a site without custom blocks, TypeScript and Tailwind never load.
 */
export function useCustomBlocks(custom: CustomBlock[] | undefined, siteId: string | null): CustomState {
  const list = custom ?? EMPTY;
  const [status, setStatus] = useState<{
    ready: boolean;
    compiled: CompiledBlock[];
    failed: string[];
    list: CustomBlock[] | null;
  }>({
    ready: false,
    compiled: [],
    failed: [],
    list: null,
  });
  // The site where "draw them anyway" was chosen this session; the marker is ignored for it.
  const [allowed, setAllowed] = useState<string | null>(null);
  // The marker is read ONCE when the site opens: it is written again once the
  // canvas is set up, so reading it on every render would take our own
  // marker for "the previous open did not finish".
  const [opening, setOpening] = useState<{ siteId: string; unfinished: boolean } | null>(null);
  if (siteId && opening?.siteId !== siteId) setOpening({ siteId, unfinished: readMarker(siteId) });
  const safe = !!siteId && opening?.siteId === siteId && opening.unfinished && allowed !== siteId;

  useEffect(() => {
    if (!siteId) return;
    let cancelled = false;
    if (!list.length) {
      setCustomCss("");
      setStatus({ ready: true, compiled: [], failed: [], list });
      return;
    }
    void (async () => {
      try {
        const { compiled, failed } = await compileCustomBlocks(list, Object.keys(blocks));
        const css = await customBlockCss(compiled.map((b) => b.sourceText)).catch((err) => {
          console.warn("[custom] could not produce Tailwind CSS", err);
          return "";
        });
        if (cancelled) return;
        setCustomCss(css);
        setStatus({ ready: true, compiled, failed: failed.map((h) => h.name), list });
      } catch (err) {
        /*
          An unexpected error: the canvas is set up anyway, and the custom blocks
          sit as placeholders like blocks that failed to compile. Before, when the
          promise was rejected, "ready" never came and the editor stayed at
          "Loading", toolbar and all.
        */
        console.warn("[custom] could not compile the custom blocks", err);
        if (cancelled) return;
        setCustomCss("");
        setStatus({ ready: true, compiled: [], failed: list.map((b) => b.name), list });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [list, siteId]);

  // The list changed but the new compile has not finished: if the canvas were
  // set up with the old result, the new block's type would not be recognised;
  // we wait.
  const ready = status.ready && status.list === list;
  const isRendering = ready && !safe && status.compiled.length > 0;

  // The marker must be written BEFORE the canvas is set up with the custom
  // blocks: if drawing freezes, no later line runs. Writing during render is
  // a side effect, but it does no more than write the same value again.
  if (isRendering && siteId) writeMarker(siteId, true);

  useEffect(() => {
    if (!isRendering || !siteId) return;
    const clear = () => writeMarker(siteId, false);
    const time = setTimeout(clear, MARKER_TTL_MS);
    // If the tab closes normally, the open must not count as "unfinished".
    window.addEventListener("pagehide", clear);
    return () => {
      clearTimeout(time);
      window.removeEventListener("pagehide", clear);
      // The editor was left, or the canvas is being set up again: neither is a freeze.
      clear();
    };
  }, [isRendering, siteId]);

  const render = useCallback(() => {
    if (!siteId) return;
    writeMarker(siteId, false);
    setAllowed(siteId);
  }, [siteId]);

  // The ids must stay stable: the editor config depends on them, and every
  // new array would set the canvas up from scratch.
  const suspended = useMemo(
    () => (safe && status.compiled.length ? status.compiled.map((b) => b.name) : EMPTY_NAMES),
    [safe, status.compiled],
  );
  return {
    ready,
    compiled: safe ? EMPTY_COMPILED : status.compiled,
    failed: status.failed,
    suspended,
    render,
  };
}

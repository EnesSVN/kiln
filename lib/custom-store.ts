import { useSyncExternalStore } from "react";

/**
 * The CSS the canvas produces for custom blocks.
 *
 * The same reason as theme-store: the canvas is inside the iframe and
 * renders its CSS there itself (puck/config · CanvasRoot). Belongs to the
 * studio, does NOT go into the export.
 */
let css = "";
const listeners = new Set<() => void>();

export function setCustomCss(updated: string): void {
  if (updated === css) return;
  css = updated;
  for (const d of listeners) d();
}

function subscribe(d: () => void): () => void {
  listeners.add(d);
  return () => {
    listeners.delete(d);
  };
}

const snapshot = () => css;

export function useCustomCss(): string {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

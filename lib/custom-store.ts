import { useSyncExternalStore } from "react";

/**
 * Tuvalin kendi blokları için ürettiği CSS.
 *
 * theme-store ile aynı gerekçe: tuval iframe'in içinde ve CSS'i oraya
 * kendisi basıyor (puck/config · CanvasRoot). Studio'ya ait, çıktıya GİTMEZ.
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

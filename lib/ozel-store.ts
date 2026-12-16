import { useSyncExternalStore } from "react";

/**
 * Tuvalin kendi blokları için ürettiği CSS.
 *
 * theme-store ile aynı gerekçe: tuval iframe'in içinde ve CSS'i oraya
 * kendisi basıyor (puck/config · CanvasRoot). Studio'ya ait, çıktıya GİTMEZ.
 */
let css = "";
const dinleyiciler = new Set<() => void>();

export function setOzelCss(yeni: string): void {
  if (yeni === css) return;
  css = yeni;
  for (const d of dinleyiciler) d();
}

function abone(d: () => void): () => void {
  dinleyiciler.add(d);
  return () => {
    dinleyiciler.delete(d);
  };
}

const anlik = () => css;

export function useOzelCss(): string {
  return useSyncExternalStore(abone, anlik, anlik);
}

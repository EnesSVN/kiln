"use client";

import { useSyncExternalStore } from "react";

/**
 * Kilitli bloklar — abone olunabilir depo.
 *
 * Neden ayrı depo? Puck'ın `resolvePermissions` çağrısı config içinden
 * çalışıyor ve React durumuna erişemiyor; theme-store ile aynı desen
 * kullanılıyor. Kaynak veri Site.locked, bu depo onun canlı kopyası.
 *
 * Kilit EDİTÖR durumu: blok props'una konsa indirilen content/site.json'a
 * sızardı. Site.locked ayrı alanda duruyor ve export sırasında siliniyor.
 */

let locked = new Set<string>();
const subscribers = new Set<() => void>();
/** useSyncExternalStore referans eşitliği istiyor: her değişimde yeni dizi. */
let snapshot: string[] = [];

function publish() {
  snapshot = [...locked].sort();
  subscribers.forEach((f) => f());
}

export function setLocked(ids: string[] | undefined): void {
  locked = new Set(ids ?? []);
  publish();
}

export function toggleLock(id: string): void {
  if (locked.has(id)) locked.delete(id);
  else locked.add(id);
  publish();
}

export function isLocked(id: string): boolean {
  return locked.has(id);
}

export function lockedIds(): string[] {
  return snapshot;
}

export function useLockedIds(): string[] {
  return useSyncExternalStore(
    (f) => {
      subscribers.add(f);
      return () => subscribers.delete(f);
    },
    () => snapshot,
    () => snapshot,
  );
}

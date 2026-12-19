"use client";

import { useSyncExternalStore } from "react";

/**
 * Locked blocks — a store you can subscribe to.
 *
 * Why a separate store? Puck's `resolvePermissions` call runs inside the
 * config and cannot reach React state; the same pattern as theme-store is
 * used. The source data is Site.locked, this store is its live copy.
 *
 * A lock is EDITOR state: if it were put in the block's props it would
 * leak into the downloaded content/site.json. Site.locked is a separate
 * field and is deleted during export.
 */

let locked = new Set<string>();
const subscribers = new Set<() => void>();
/** useSyncExternalStore wants reference equality: a new array on every change. */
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

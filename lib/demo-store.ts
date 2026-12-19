"use client";

import { useSyncExternalStore } from "react";

/**
 * The "Load demo" action — the only button that reaches from the canvas
 * to the editor shell.
 *
 * The empty canvas message sits inside Puck's iframe; for a button there
 * to change the site, it needs access to the editor's load function. It
 * cannot be passed as a prop: Puck's override mechanism sits in between.
 * The same pattern as lang-store — a module singleton; both sides live in
 * the same JS realm, so the iframe boundary is not a problem.
 *
 * NOT site data: nothing is written to storage or the export.
 */

type Loader = ((id: string) => void) | null;
/** The button shows the site's name, not its id (not "kepenk"). */
export type DemoOption = { id: string; name: string };

let current: Loader = null;
let demos: DemoOption[] = [];
const subscribers = new Set<() => void>();
/** useSyncExternalStore must see the same reference, or it loops forever. */
let snapshot: { load: Loader; demos: DemoOption[] } = { load: null, demos: [] };

function publish() {
  snapshot = { load: current, demos };
  subscribers.forEach((f) => f());
}

export function setDemoLoader(fn: Loader, options: DemoOption[]): void {
  current = fn;
  demos = options;
  publish();
}

const EMPTY = { load: null as Loader, demos: [] as DemoOption[] };

export function useDemoLoader() {
  return useSyncExternalStore(
    (f) => {
      subscribers.add(f);
      return () => subscribers.delete(f);
    },
    () => snapshot,
    () => EMPTY,
  );
}

"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_LANG, isLang, type Lang } from "./i18n";
import { setSchemaLang } from "./schema";
import { loadLang, saveLang } from "./storage";

/**
 * Editor language — a small store you can subscribe to.
 *
 * The same pattern as theme-store: when the language changes, both Kiln's
 * shell and the Puck config (the labels are embedded in the config tree)
 * must be rebuilt.
 *
 * NOT site data: the downloaded repo does not know which language the
 * editor was used in. That is why it is written to browser preferences,
 * not to the Site schema.
 */

let current: Lang = DEFAULT_LANG;
let wasRead = false;
const subscribers = new Set<() => void>();

function readInitialLang(): Lang {
  if (!wasRead && typeof window !== "undefined") {
    const saved = loadLang();
    if (isLang(saved)) current = saved;
    wasRead = true;
    setSchemaLang(current);
  }
  return current;
}

export function setLang(next: Lang): void {
  if (next === current) return;
  current = next;
  wasRead = true;
  setSchemaLang(next);
  saveLang(next);
  subscribers.forEach((f) => f());
}

export function getLang(): Lang {
  return readInitialLang();
}

export function useLang(): Lang {
  return useSyncExternalStore(
    (f) => {
      subscribers.add(f);
      return () => subscribers.delete(f);
    },
    () => readInitialLang(),
    // Always the default on the server: so there is no hydration mismatch.
    () => DEFAULT_LANG,
  );
}

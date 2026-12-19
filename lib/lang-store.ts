"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_LANG, isLang, type Lang } from "./i18n";
import { setSchemaLang } from "./schema";
import { loadLang, saveLang } from "./storage";

/**
 * Editör dili — abone olunabilir küçük depo.
 *
 * theme-store ile aynı desen: dil değişince hem Kiln'in kabuğu hem de Puck
 * config'i (etiketler config ağacına gömülü) yeniden kurulmalı.
 *
 * Site verisi DEĞİL: indirilen repo editörün hangi dilde kullanıldığını
 * bilmez. Bu yüzden Site şemasına değil tarayıcı tercihlerine yazılıyor.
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
    // Sunucuda her zaman varsayılan: hidrasyon farkı çıkmasın.
    () => DEFAULT_LANG,
  );
}

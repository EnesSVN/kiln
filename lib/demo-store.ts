"use client";

import { useSyncExternalStore } from "react";

/**
 * "Demo yükle" eylemi — tuvalden editör kabuğuna uzanan tek düğme.
 *
 * Boş tuval mesajı Puck'ın iframe'i içinde duruyor; oradaki bir düğmenin
 * siteyi değiştirebilmesi için editörün yükleme işlevine erişmesi gerekiyor.
 * Prop olarak geçemiyor: araya Puck'ın override mekanizması giriyor.
 * lang-store ile aynı desen — modül tekili, iki taraf da aynı JS
 * gerçekliğinde olduğu için iframe sınırı sorun değil.
 *
 * Site verisi DEĞİL: hiçbir şey depoya ya da çıktıya yazılmıyor.
 */

type Loader = ((id: string) => void) | null;
/** Düğmede kimlik değil sitenin adı görünüyor ("kepenk" değil). */
export type DemoOption = { id: string; name: string };

let current: Loader = null;
let demos: DemoOption[] = [];
const subscribers = new Set<() => void>();
/** useSyncExternalStore aynı referansı görmeli, yoksa sonsuz döngü olur. */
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

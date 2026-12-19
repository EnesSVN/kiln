import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

// jsdom'da olmayan tarayıcı API'leri — editör ve Puck bunlara dokunuyor.
class MockObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}
const g = globalThis as Record<string, unknown>;
g.ResizeObserver ??= MockObserver;
g.IntersectionObserver ??= MockObserver;
if (!window.matchMedia) {
  window.matchMedia = (q: string) =>
    ({
      matches: false,
      media: q,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}
Element.prototype.scrollIntoView ??= () => {};
// jsdom innerText'i bilmiyor; Puck'ın tuvalde yazma alanı onu okuyor.
if (!("innerText" in HTMLElement.prototype)) {
  Object.defineProperty(HTMLElement.prototype, "innerText", {
    get(this: HTMLElement) {
      return this.textContent ?? "";
    },
    set(this: HTMLElement, v: string) {
      this.textContent = v;
    },
  });
}

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  // Görsel deposu da her testte boş başlasın: önceki testin yazdığı görsel
  // sonrakinde "bulundu" sayılırsa kayıp görsel hatası gizlenir. Yeni bir
  // IndexedDB ve modülün tuttuğu bağlantıyla önbelleğin sıfırlanması.
  globalThis.indexedDB = new IDBFactory();
  const { setBackend } = await import("@/lib/image-store");
  setBackend(undefined);
});
/*
  Editör açılınca görsel bakımı (gorselBakimi) arka planda IndexedDB'yi
  bekliyor. Kısa bir test bakım bitmeden kapanınca bakım, ortam söküldükten
  sonra window'a dokunup "window is not defined" atıyordu (dört koşudan
  birinde, rastgele dosyada). Her test, başlattığı bakımların bitmesini
  bekleyerek kapanıyor.
*/
const pendingMaintenance = new Set<Promise<unknown>>();
vi.mock("@/lib/storage", async (original) => {
  const m = await original<typeof import("@/lib/storage")>();
  return {
    ...m,
    imageMaintenance: () => {
      const is = m.imageMaintenance();
      pendingMaintenance.add(is);
      void is.finally(() => pendingMaintenance.delete(is)).catch(() => {});
      return is;
    },
  };
});
afterEach(async () => {
  cleanup();
  await Promise.allSettled([...pendingMaintenance]);
});

// Puck tuvali bir iframe'de çiziyor; jsdom iframe'in srcdoc'unu yüklemiyor.
// Testte tuval aynı belgede çizilsin ki bloklar görülebilsin. Editörün geri
// kalanı olduğu gibi.
vi.mock("@puckeditor/core", async (original) => {
  const m = await original<typeof import("@puckeditor/core")>();
  const { createElement } = await import("react");
  const Puck = (props: Parameters<typeof m.Puck>[0]) =>
    createElement(m.Puck, { ...props, iframe: { enabled: false } });
  return { ...m, Puck };
});

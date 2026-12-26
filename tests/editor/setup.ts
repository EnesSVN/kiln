import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { cleanup, configure } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

// findBy and waitFor give up after one second by default. On a busy machine
// (CI running several jobs) the editor can take longer to settle, and a test
// failed although nothing was wrong; five seconds still stays far below the
// test timeout.
configure({ asyncUtilTimeout: 5000 });

// Browser APIs missing in jsdom — the editor and Puck touch them.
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
// jsdom does not know innerText; Puck's text field on the canvas reads it.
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
  // The image store starts empty in every test too: if an image written by
  // the previous test counted as "found" in the next, a lost-image bug would
  // be hidden. A new IndexedDB, and the cache reset together with the
  // connection the module holds.
  globalThis.indexedDB = new IDBFactory();
  const { setBackend } = await import("@/lib/image-store");
  setBackend(undefined);
});
/*
  When the editor opens, image maintenance (imageMaintenance) waits on IndexedDB
  in the background. When a short test closed before maintenance finished,
  maintenance touched window after the environment was torn down and threw
  "window is not defined" (one run in four, in a random file). Every test
  closes by waiting for the maintenance it started to finish.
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

// Puck draws the canvas in an iframe; jsdom does not load the iframe's
// srcdoc. In tests the canvas is drawn in the same document so the blocks
// can be seen. The rest of the editor is as it is.
vi.mock("@puckeditor/core", async (original) => {
  const m = await original<typeof import("@puckeditor/core")>();
  const { createElement } = await import("react");
  const Puck = (props: Parameters<typeof m.Puck>[0]) =>
    createElement(m.Puck, { ...props, iframe: { enabled: false } });
  return { ...m, Puck };
});

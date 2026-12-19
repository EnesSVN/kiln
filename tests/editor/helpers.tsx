import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, vi } from "vitest";
import EditPage from "@/app/edit/page";
import { SAVE_DEBOUNCE_MS } from "@/app/edit/edit-utils";
import { loadSite } from "@/lib/storage";
import type { Site } from "@/lib/types";

/** Editörü açar ve yüklenmesini bekler. */
export async function openEditor() {
  const result = render(<EditPage />);
  await screen.findByRole("button", { name: /^(Pages|Sayfalar)$/ }, { timeout: 10000 });
  return result;
}

/** Otomatik kayıt beklendikten sonra tarayıcıda duran site. */
export async function savedSite(): Promise<Site> {
  await act(() => new Promise((r) => setTimeout(r, SAVE_DEBOUNCE_MS + 100)));
  const site = loadSite();
  expect(site).toBeTruthy();
  return site as Site;
}

/** Sol çekmecedeki bloğa tıklar (sayfanın sonuna ekler). */
export function addBlock(type: string) {
  const item = screen.getByTestId(`drawer-item:${type}`);
  fireEvent.click(item.querySelector("[class*='DrawerItem-name']") ?? item);
}

/** Tuvaldeki bloğu bekler: `tip` türünden ilk blok. */
export function onCanvas(type: string): Promise<HTMLElement> {
  return waitFor(() => {
    const e = document.querySelector(`[data-puck-component^='${type}-']`) as HTMLElement | null;
    if (!e) throw new Error(`${type} tuvalde yok`);
    return e;
  });
}

/** Üst çubuktaki düğme. */
export function button(name: RegExp | string) {
  return screen.getByRole("button", { name: name });
}

/**
 * Üst çubuktaki açılır menüden bir öğe seçer ("Diğer" → "Sıfırdan başla",
 * "Dışa aktar" → "Next.js projesi"). Menü gövdeye portal ile çiziliyor.
 */
export function selectFromMenu(menu: RegExp | string, item: RegExp | string) {
  fireEvent.click(screen.getByRole("button", { name: menu }));
  const el = screen.queryByRole("menuitem", { name: item }) ?? screen.getByRole("menuitemradio", { name: item });
  fireEvent.click(el);
}

/** İndirilen dosyaları yakalar: URL.createObjectURL'e giden Blob'lar. */
export function captureDownloads() {
  const files: { name: string; blob: Blob }[] = [];
  let last: Blob | null = null;
  vi.spyOn(URL, "createObjectURL").mockImplementation((b) => {
    last = b as Blob;
    return "blob:test";
  });
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    if (last) files.push({ name: this.download, blob: last });
  });
  return files;
}

export { act, fireEvent, screen, waitFor, within };

import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, vi } from "vitest";
import EditPage from "@/app/edit/page";
import { SAVE_DEBOUNCE_MS } from "@/app/edit/edit-utils";
import { loadSite } from "@/lib/storage";
import type { Site } from "@/lib/types";

/** Editörü açar ve yüklenmesini bekler. */
export async function editoruAc() {
  const sonuc = render(<EditPage />);
  await screen.findByRole("button", { name: /^(Pages|Sayfalar)$/ }, { timeout: 10000 });
  return sonuc;
}

/** Otomatik kayıt beklendikten sonra tarayıcıda duran site. */
export async function kayitliSite(): Promise<Site> {
  await act(() => new Promise((r) => setTimeout(r, SAVE_DEBOUNCE_MS + 100)));
  const site = loadSite();
  expect(site).toBeTruthy();
  return site as Site;
}

/** Sol çekmecedeki bloğa tıklar (sayfanın sonuna ekler). */
export function blokEkle(tip: string) {
  const oge = screen.getByTestId(`drawer-item:${tip}`);
  fireEvent.click(oge.querySelector("[class*='DrawerItem-name']") ?? oge);
}

/** Tuvaldeki bloğu bekler: `tip` türünden ilk blok. */
export function tuvalde(tip: string): Promise<HTMLElement> {
  return waitFor(() => {
    const e = document.querySelector(`[data-puck-component^='${tip}-']`) as HTMLElement | null;
    if (!e) throw new Error(`${tip} tuvalde yok`);
    return e;
  });
}

/** Üst çubuktaki düğme. */
export function dugme(ad: RegExp | string) {
  return screen.getByRole("button", { name: ad });
}

/**
 * Üst çubuktaki açılır menüden bir öğe seçer ("Diğer" → "Sıfırdan başla",
 * "Dışa aktar" → "Next.js projesi"). Menü gövdeye portal ile çiziliyor.
 */
export function menudenSec(menu: RegExp | string, oge: RegExp | string) {
  fireEvent.click(screen.getByRole("button", { name: menu }));
  const el = screen.queryByRole("menuitem", { name: oge }) ?? screen.getByRole("menuitemradio", { name: oge });
  fireEvent.click(el);
}

/** İndirilen dosyaları yakalar: URL.createObjectURL'e giden Blob'lar. */
export function indirmeleriYakala() {
  const dosyalar: { ad: string; blob: Blob }[] = [];
  let son: Blob | null = null;
  vi.spyOn(URL, "createObjectURL").mockImplementation((b) => {
    son = b as Blob;
    return "blob:test";
  });
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    if (son) dosyalar.push({ ad: this.download, blob: son });
  });
  return dosyalar;
}

export { act, fireEvent, screen, waitFor, within };

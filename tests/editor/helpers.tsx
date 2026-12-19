import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, vi } from "vitest";
import EditPage from "@/app/edit/page";
import { SAVE_DEBOUNCE_MS } from "@/app/edit/edit-utils";
import { loadSite } from "@/lib/storage";
import type { Site } from "@/lib/types";

/** Opens the editor and waits for it to load. */
export async function openEditor() {
  const result = render(<EditPage />);
  await screen.findByRole("button", { name: /^(Pages|Sayfalar)$/ }, { timeout: 10000 });
  return result;
}

/** The site in the browser after the autosave has been waited for. */
export async function savedSite(): Promise<Site> {
  await act(() => new Promise((r) => setTimeout(r, SAVE_DEBOUNCE_MS + 100)));
  const site = loadSite();
  expect(site).toBeTruthy();
  return site as Site;
}

/** Clicks a block in the left drawer (adds it to the end of the page). */
export function addBlock(type: string) {
  const item = screen.getByTestId(`drawer-item:${type}`);
  fireEvent.click(item.querySelector("[class*='DrawerItem-name']") ?? item);
}

/** Waits for a block on the canvas: the first block of type `type`. */
export function onCanvas(type: string): Promise<HTMLElement> {
  return waitFor(() => {
    const e = document.querySelector(`[data-puck-component^='${type}-']`) as HTMLElement | null;
    if (!e) throw new Error(`${type} tuvalde yok`);
    return e;
  });
}

/** A button in the top bar. */
export function button(name: RegExp | string) {
  return screen.getByRole("button", { name: name });
}

/**
 * Picks an item from a dropdown in the top bar ("More" → "Start from
 * scratch", "Export" → "Next.js project"). The menu is drawn into the body
 * through a portal.
 */
export function selectFromMenu(menu: RegExp | string, item: RegExp | string) {
  fireEvent.click(screen.getByRole("button", { name: menu }));
  const el = screen.queryByRole("menuitem", { name: item }) ?? screen.getByRole("menuitemradio", { name: item });
  fireEvent.click(el);
}

/** Captures downloaded files: the Blobs passed to URL.createObjectURL. */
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

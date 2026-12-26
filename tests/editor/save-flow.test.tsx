import { afterEach, expect, test, vi } from "vitest";
import { DEMOS, pickNotice } from "@/app/edit/edit-utils";
import { parseSite } from "@/lib/schema";
import { SITES_STORAGE_KEY, listSites, loadSite, saveSite } from "@/lib/storage";
import type { Site } from "@/lib/types";
import { act, addBlock, openEditor, fireEvent, savedSite, screen, onCanvas, waitFor, selectFromMenu } from "./helpers";

afterEach(() => vi.restoreAllMocks());

// Step 25 · save flow: M38, M63, M67, M71, M72.

const menu = () => fireEvent.click(screen.getByRole("button", { name: /^(Sites|Siteler)/ }));
const wait = (ms: number) => act(() => new Promise((r) => setTimeout(r, ms)));

function siteWithCodeBlock(): Site {
  return {
    ...parseSite(DEMOS.kepenk),
    id: "eski-musteri",
    custom: [{ name: "Kutu", source: "export default function Kutu() {\n  return <section>k</section>;\n}\n" }],
    locked: [parseSite(DEMOS.kepenk).pages[0].nodes[0].id],
    collections: [
      {
        name: "ekip",
        label: "Ekip",
        fields: [{ key: "title", label: "Ad", type: "text" }],
        entries: [{ slug: "ayse", data: { title: "Ayşe" } }],
      },
    ],
  } as Site;
}

test("M38: a new site does not carry over the previous site's code blocks and locks", async () => {
  saveSite(siteWithCodeBlock());
  await openEditor();
  menu();
  fireEvent.click(screen.getByRole("menuitem", { name: "+ New site" }));
  // Let the canvas be set up again with the new (empty) site, then add a block.
  await waitFor(() => expect(document.querySelector("[data-puck-component]")).toBeNull(), { timeout: 15000 });
  addBlock("CTA");
  await onCanvas("CTA");
  const updated = await savedSite();
  expect(updated.id).not.toBe("eski-musteri");
  expect(updated.custom).toBeUndefined();
  expect(updated.locked).toBeUndefined();
  expect(updated.collections).toBeUndefined();
});

test("M38: start from scratch deletes code blocks and locks too", async () => {
  saveSite(siteWithCodeBlock());
  await openEditor();
  vi.spyOn(window, "confirm").mockReturnValue(true);
  selectFromMenu("More", "Start over");
  await waitFor(() => expect(document.querySelector("[data-puck-component]")).toBeNull(), { timeout: 15000 });
  addBlock("CTA");
  await onCanvas("CTA");
  const site = await savedSite();
  expect(site.id).toBe("eski-musteri");
  expect(site.custom).toBeUndefined();
  expect(site.locked).toBeUndefined();
  expect(site.collections).toBeUndefined();
});

test("M63: an open site deleted right after the last edit does not come back to life", async () => {
  await openEditor();
  addBlock("CTA");
  await onCanvas("CTA");
  const toDelete = (await savedSite()).id;
  saveSite({ ...parseSite(DEMOS.kepenk), id: "kalan", meta: { ...parseSite(DEMOS.kepenk).meta, title: "Kalan" } });
  // savedSite replaced the valid record; the open site is still "to be deleted".
  addBlock("FAQ");
  await onCanvas("FAQ");
  vi.spyOn(window, "confirm").mockReturnValue(true);
  menu();
  const remove = screen
    .getAllByRole("button")
    .find((b) => b.getAttribute("aria-label")?.startsWith("Delete") && !b.getAttribute("aria-label")?.includes("Kalan"));
  expect(remove).toBeTruthy();
  fireEvent.click(remove!);
  await wait(800);
  expect(listSites().map((s) => s.id)).not.toContain(toDelete);
  expect(loadSite()?.id).toBe("kalan");
});

test("M72: a site that cannot be deleted stays put and the user is told", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await openEditor();
  addBlock("CTA");
  const open = (await savedSite()).id;
  const original = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, k, v) {
    if (k === SITES_STORAGE_KEY) throw new DOMException("missing", "SecurityError");
    return original.call(this, k, v);
  });
  vi.spyOn(window, "confirm").mockReturnValue(true);
  menu();
  fireEvent.click(screen.getAllByRole("button").find((b) => b.getAttribute("aria-label")?.startsWith("Delete"))!);
  await screen.findByText("Could not delete the site.");
  expect(listSites().map((s) => s.id)).toContain(open);
  await onCanvas("CTA");
});

test("M67: no second-tab warning when another tab saves a DIFFERENT site", async () => {
  await openEditor();
  addBlock("CTA");
  const open = await savedSite();
  const once = localStorage.getItem(SITES_STORAGE_KEY);
  const map = JSON.parse(once!);
  const withOther = { ...map, other: { ...open, id: "baska" } };
  await act(async () => {
    window.dispatchEvent(
      new StorageEvent("storage", { key: SITES_STORAGE_KEY, oldValue: once, newValue: JSON.stringify(withOther) }),
    );
  });
  expect(screen.queryByText("Kiln is open in another tab")).toBeNull();

  // A write that changes the open site shows the warning.
  const modified = { ...withOther, [open.id]: { ...open, meta: { ...open.meta, title: "Öbür sekme" } } };
  await act(async () => {
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: SITES_STORAGE_KEY,
        oldValue: JSON.stringify(withOther),
        newValue: JSON.stringify(modified),
      }),
    );
  });
  await screen.findByText("Kiln is open in another tab");
});

test("M71: an info message right after does not overwrite the save error strip; closing and a new error go through", () => {
  const error = { kind: "error" as const, title: "Not saved", persistent: true };
  const info = { kind: "info" as const, title: "Loaded" };
  expect(pickNotice(error, info)).toBe(error);
  expect(pickNotice(error, null)).toBe(null);
  const newError = { kind: "error" as const, title: "Başka" };
  expect(pickNotice(error, newError)).toBe(newError);
  expect(pickNotice({ kind: "error", title: "x" }, info)).toBe(info);
});

test("M71: opening a file that cannot be saved: 'Loaded' does not overwrite the 'Not saved' strip", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await openEditor();
  const original = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, k, v) {
    if (k === SITES_STORAGE_KEY) throw new DOMException("dolu", "QuotaExceededError");
    return original.call(this, k, v);
  });
  const file = { ...parseSite(DEMOS.kepenk), id: "dosyadan" };
  await act(async () => {
    const input = document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
    fireEvent.change(input, {
      target: { files: [new File([JSON.stringify(file)], "s.json", { type: "application/json" })] },
    });
  });
  await waitFor(() => expect(screen.getAllByText("Not saved").length).toBeGreaterThan(0));
  expect(screen.queryByText(/^Loaded:/)).toBeNull();
});

test("M96: if start from scratch will change the site language, the confirmation says so", async () => {
  // The interface is English, kepenk is Turkish: the language will change.
  saveSite(siteWithCodeBlock());
  await openEditor();
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  selectFromMenu("More", "Start over");
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(confirm.mock.calls[0][0]).toMatch(/language also changes to English/);
  // Cancelled: the site and its language as they were.
  expect(loadSite()?.meta.lang).toBe("tr");
});

test("M96: if the language is the same, the confirmation has no language sentence", async () => {
  const site = siteWithCodeBlock();
  saveSite({ ...site, meta: { ...site.meta, lang: "en" } });
  await openEditor();
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  selectFromMenu("More", "Start over");
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(confirm.mock.calls[0][0]).not.toMatch(/language/);
});

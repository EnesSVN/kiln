import { afterEach, expect, test, vi } from "vitest";
import { DEMOS } from "@/app/edit/edit-utils";
import { parseSite } from "@/lib/schema";
import { loadSite } from "@/lib/storage";
import type { Site } from "@/lib/types";
import { act, openEditor, fireEvent, captureDownloads, savedSite, screen, waitFor } from "./helpers";

afterEach(() => vi.restoreAllMocks());

// M29 · M64 · M36: an unreadable record must be recoverable and never overwritten.

function validSite(id: string, title: string): Site {
  return { ...parseSite(DEMOS.kepenk), id, meta: { ...parseSite(DEMOS.kepenk).meta, title: title } };
}

/** Puts a site that does not pass the schema into storage. */
function writeStorage(sites: Record<string, unknown>, valid: string) {
  localStorage.setItem("kiln:schema", "2");
  localStorage.setItem("kiln:sites", JSON.stringify(sites));
  localStorage.setItem("kiln:current", valid);
}

test("M64: a broken site on open is repaired with 'Repair and open' under the same id and opened", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const corrupt = { ...validSite("k", "Bozuk"), meta: { ...validSite("k", "x").meta, title: 42 } };
  const blockCount = corrupt.pages[0].nodes.length;
  writeStorage({ k: corrupt }, "k");
  await openEditor();
  await screen.findByText("Your saved site could not be read");
  expect(screen.getByRole("button", { name: "Download it as JSON" })).toBeTruthy();
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Repair and open" }));
  });
  await screen.findByText("Site repaired and opened");
  expect(screen.getByText(/meta\.title: reset to its default/)).toBeTruthy();
  const site = await savedSite();
  expect(site.id).toBe("k");
  expect(site.pages[0].nodes).toHaveLength(blockCount);
});

test("M29: a broken site opened from the menu shows the recovery strip too", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const corrupt = validSite("k", "Bozuk site");
  const first = corrupt.pages[0].nodes[0].id;
  delete (corrupt.pages[0].nodes[0] as { type?: string }).type;
  writeStorage({ a1: validSite("a1", "Sağlam"), k: corrupt }, "a1");
  await openEditor();
  fireEvent.click(screen.getByRole("button", { name: /^Sites/ }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Bozuk site" }));
  // Not "JSON could not be loaded": what is broken, repairing and downloading.
  await screen.findByText("Your saved site could not be read");
  expect(screen.getByText(/pages\.0\.nodes\.0\.type/)).toBeTruthy();
  expect(screen.queryByText(/Could not load JSON/)).toBeNull();
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Repair and open" }));
  });
  await screen.findByText("Site repaired and opened");
  const site = await savedSite();
  expect(site.id).toBe("k");
  expect(site.pages[0].nodes.some((n) => n.id === first)).toBe(false);
  expect(site.meta.title).toBe("Bozuk site");
});

test("M36: unreadable storage can be downloaded and is backed up before the first save", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const raw = '{"a1": {"id": "a1", "meta": {"title": "Kayıp"';
  localStorage.setItem("kiln:schema", "2");
  localStorage.setItem("kiln:sites", raw);
  const downloaded = captureDownloads();
  await openEditor();
  await screen.findByText(/Nothing was deleted/);
  expect(screen.queryByRole("button", { name: "Repair and open" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Download it as JSON" }));
  expect(downloaded).toHaveLength(1);
  expect(await downloaded[0].blob.text()).toBe(raw);

  // Carry on with an empty site: the save writes only after backing up the broken storage.
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /^Sites/ }));
  });
  fireEvent.click(screen.getByRole("menuitem", { name: "+ New site" }));
  await waitFor(() => expect(loadSite()).toBeTruthy());
  const backup = Object.keys(localStorage).find((k) => k.startsWith("kiln:sites:bozuk:"));
  expect(backup).toBeTruthy();
  expect(localStorage.getItem(backup!)).toBe(raw);
});

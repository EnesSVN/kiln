import { afterEach, expect, test, vi } from "vitest";
import { SITES_STORAGE_KEY, loadSite } from "@/lib/storage";
import { act, addBlock, button, openEditor, fireEvent, savedSite, screen, onCanvas, waitFor } from "./helpers";

afterEach(() => vi.restoreAllMocks());

/** Opens the Sites menu. */
const menu = () => fireEvent.click(screen.getByRole("button", { name: /^(Sites|Siteler)/ }));

test("M5: a new name longer than 60 characters is trimmed and the site reads on reopen", async () => {
  const first = await openEditor();
  addBlock("FAQ");
  await onCanvas("FAQ");
  vi.spyOn(window, "prompt").mockReturnValue(`  ${"Ç".repeat(75)}  `);
  menu();
  fireEvent.click(screen.getByRole("menuitem", { name: "Rename this site…" }));
  const site = await savedSite();
  expect(site.meta.title).toBe("Ç".repeat(60));

  first.unmount();
  await openEditor();
  // Not an empty site: the same site opened.
  expect(loadSite()?.id).toBe(site.id);
  await onCanvas("FAQ");
});

/** Makes writing the site to localStorage fail with a quota error; returns a function that undoes it. */
function fillQuota() {
  const original = Storage.prototype.setItem;
  const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, k, v) {
    if (k === SITES_STORAGE_KEY) throw new DOMException("dolu", "QuotaExceededError");
    return original.call(this, k, v);
  });
  return () => spy.mockRestore();
}

test("M6: after a quota error ⌘S tries writing again", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await openEditor();
  const open = fillQuota();
  addBlock("FAQ");
  await onCanvas("FAQ");
  // The delayed save hit the quota.
  await waitFor(() => expect(screen.getAllByText("Not saved").length).toBeGreaterThan(0), { timeout: 5000 });
  expect(loadSite()?.pages[0].nodes.some((n) => n.type === "FAQ") ?? false).toBe(false);

  // Space was freed (e.g. the user deleted an old site), ⌘S.
  open();
  await act(async () => {
    fireEvent.keyDown(window, { key: "s", metaKey: true });
  });
  expect(loadSite()?.pages[0].nodes.some((n) => n.type === "FAQ")).toBe(true);
});

test("M6: opening a new site with an unsaved change asks for confirmation", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await openEditor();
  addBlock("CTA");
  await onCanvas("CTA");
  const once = (await savedSite()).id;
  fillQuota();
  addBlock("FAQ");
  await onCanvas("FAQ");
  await waitFor(() => expect(screen.getAllByText("Not saved").length).toBeGreaterThan(0), { timeout: 5000 });

  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  menu();
  fireEvent.click(screen.getByRole("menuitem", { name: "+ New site" }));
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining("could not be saved"));
  // "No": the open site and the work on the canvas stay in place.
  await onCanvas("FAQ");
  expect(button(/^(Sites|Siteler)/)).toBeTruthy();
  expect(loadSite()?.id).toBe(once);
});

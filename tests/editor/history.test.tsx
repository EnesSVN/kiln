import { afterEach, expect, test, vi } from "vitest";
import { DEMOS } from "@/app/edit/edit-utils";
import { versionTime } from "@/app/edit/HistoryPanel";
import { parseSite } from "@/lib/schema";
import { saveSite } from "@/lib/storage";
import { button, openEditor, fireEvent, savedSite, screen, waitFor, within, selectFromMenu } from "./helpers";

afterEach(() => vi.restoreAllMocks());

const customer = () => ({ ...parseSite(DEMOS.kepenk), id: "musteri" });
const blocks = () => document.querySelectorAll("[data-puck-component]").length;

test("a site started from scratch comes back from History; going back can be undone", async () => {
  const original = customer();
  saveSite(original);
  await openEditor();
  const initialCount = blocks();
  expect(initialCount).toBeGreaterThan(0);

  vi.spyOn(window, "confirm").mockReturnValue(true);
  selectFromMenu("More", "Start over");
  await waitFor(() => expect(blocks()).toBe(0), { timeout: 15000 });

  fireEvent.click(button("History"));
  const panel = screen.getByRole("heading", { name: "Version history" }).closest("aside")!;
  const item = within(panel).getByText("Before starting over").closest("li")!;
  expect(item.textContent).toContain(original.meta.title);
  fireEvent.click(within(item).getByRole("button", { name: "Restore" }));

  await waitFor(() => expect(blocks()).toBe(initialCount), { timeout: 15000 });
  const site = await savedSite();
  expect(site.id).toBe("musteri");
  expect(site.meta.title).toBe(original.meta.title);
  expect(site.pages[0].nodes.length).toBe(original.pages[0].nodes.length);
  // The empty state is in the history: going back can be undone.
  await waitFor(() => expect(within(panel).getByText("Before a restore")).toBeTruthy());
  expect(screen.getByText(/^Site restored to /)).toBeTruthy();
});

test("a named version is kept and can be deleted", async () => {
  saveSite(customer());
  await openEditor();
  fireEvent.click(button("History"));
  const panel = screen.getByRole("heading", { name: "Version history" }).closest("aside")!;
  expect(within(panel).getByText(/^No versions yet/)).toBeTruthy();
  fireEvent.change(within(panel).getByLabelText("Name (optional)"), { target: { value: "Teklif öncesi" } });
  fireEvent.click(within(panel).getByRole("button", { name: "Save current state as a version" }));
  const item = (await within(panel).findByText("Teklif öncesi")).closest("li")!;
  expect(item.textContent).toMatch(/^Today, /);
  vi.spyOn(window, "confirm").mockReturnValue(true);
  fireEvent.click(within(item).getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(within(panel).queryByText("Teklif öncesi")).toBeNull());
});

test("version times read well for today, yesterday and older", () => {
  const now = new Date(2026, 11, 17, 15, 0);
  expect(versionTime(new Date(2026, 11, 17, 9, 5).getTime(), "tr", now)).toBe("Bugün 09:05");
  expect(versionTime(new Date(2026, 11, 16, 23, 40).getTime(), "tr", now)).toBe("Dün 23:40");
  expect(versionTime(new Date(2026, 11, 12, 9, 30).getTime(), "en", now)).toMatch(/12 Dec 2026/);
});

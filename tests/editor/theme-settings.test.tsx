import { afterEach, expect, test, vi } from "vitest";
import { listSites } from "@/lib/storage";
import { act, addBlock, button, openEditor, fireEvent, savedSite, screen, onCanvas, waitFor, within, selectFromMenu } from "./helpers";

afterEach(() => vi.restoreAllMocks());

test("theme: a preset and a colour change are saved and stay after a reload", async () => {
  const first = await openEditor();
  fireEvent.click(button("Theme"));
  const panel = (await screen.findByRole("heading", { name: "Theme" })).closest("aside") as HTMLElement;

  fireEvent.click(within(panel).getByRole("button", { name: "Dark" }));
  let site = await savedSite();
  expect(site.tokens.colors.bg).toBe("#0e1116");
  expect(site.tokens.font.heading).toBe("spaceGrotesk");

  // Change the accent colour by hand.
  fireEvent.change(within(panel).getByLabelText("Accent hex"), { target: { value: "#ff5500" } });
  site = await savedSite();
  expect(site.tokens.colors.primary).toBe("#ff5500");
  expect(site.tokens.colors.bg).toBe("#0e1116");

  // The canvas renders the tokens into its own document.
  addBlock("CTA");
  await onCanvas("CTA");
  await waitFor(() => {
    const css = [...document.querySelectorAll("style")].map((s) => s.textContent ?? "").join("\n");
    expect(css).toContain("#ff5500");
  });

  first.unmount();
  await openEditor();
  expect((await savedSite()).tokens.colors.primary).toBe("#ff5500");
});

test("site info: title, description and language code are saved, the title stops at 60 characters", async () => {
  await openEditor();
  fireEvent.click(button("Site settings"));
  const panel = (await screen.findByRole("heading", { name: "Site settings" })).closest("aside") as HTMLElement;

  const title = within(panel).getByLabelText(/^Site title/) as HTMLInputElement;
  expect(title.maxLength).toBe(60);
  fireEvent.change(title, { target: { value: "Ayşe Fırın" } });
  fireEvent.change(within(panel).getByLabelText(/^Description/), {
    target: { value: "Taş fırında ekşi mayalı ekmek." },
  });
  fireEvent.change(within(panel).getByLabelText(/^Language code/), { target: { value: "tr" } });

  const site = await savedSite();
  expect(site.meta.title).toBe("Ayşe Fırın");
  expect(site.meta.description).toBe("Taş fırında ekşi mayalı ekmek.");
  expect(site.meta.lang).toBe("tr");
  // The name in the sites list is the same as the title too.
  expect(listSites().find((s) => s.id === site.id)?.title).toBe("Ayşe Fırın");
});

test("M11: the site address is saved, a warning shows for an invalid address", async () => {
  await openEditor();
  fireEvent.click(button("Site settings"));
  const panel = (await screen.findByRole("heading", { name: "Site settings" })).closest("aside") as HTMLElement;
  const path = within(panel).getByLabelText(/^Site address/) as HTMLInputElement;

  fireEvent.change(path, { target: { value: "ornek.com/blog" } });
  expect(within(panel).getByText(/^Not a valid address/)).toBeTruthy();
  expect(path.getAttribute("aria-invalid")).toBe("true");

  fireEvent.change(path, { target: { value: "ornek.com" } });
  expect(within(panel).queryByText(/^Not a valid address/)).toBeNull();
  expect((await savedSite()).meta.url).toBe("ornek.com");
});

test("M15: phone and address are kept while the business name is empty, and not lost when the name is deleted", async () => {
  await openEditor();
  fireEvent.click(button("Site settings"));
  const panel = (await screen.findByRole("heading", { name: "Site settings" })).closest("aside") as HTMLElement;
  const box = (name: RegExp) => within(panel).getByLabelText(name) as HTMLInputElement;

  // A phone typed while the name is empty is not swallowed.
  fireEvent.change(box(/^Phone/), { target: { value: "0212 555 00 00" } });
  expect(box(/^Phone/).value).toBe("0212 555 00 00");
  expect((await savedSite()).meta.business?.phone).toBe("0212 555 00 00");
  expect(within(panel).getByText(/^Add the business name/)).toBeTruthy();

  // When the name is typed and then deleted to fix it, the phone and address stay.
  fireEvent.change(box(/^Name/), { target: { value: "Demir" } });
  fireEvent.change(box(/^Address/), { target: { value: "Kadıköy" } });
  expect(within(panel).queryByText(/^Add the business name/)).toBeNull();
  fireEvent.change(box(/^Name/), { target: { value: "" } });
  const site = await savedSite();
  expect(site.meta.business).toMatchObject({ name: "", phone: "0212 555 00 00", address: "Kadıköy" });
  expect(box(/^Address/).value).toBe("Kadıköy");

  // When everything is emptied, the record is removed.
  fireEvent.change(box(/^Phone/), { target: { value: "" } });
  fireEvent.change(box(/^Address/), { target: { value: "" } });
  expect((await savedSite()).meta.business).toBeUndefined();
});

test("sites: a new site opens, the old one comes back, start from scratch asks for confirmation", async () => {
  await openEditor();
  addBlock("FAQ");
  await onCanvas("FAQ");
  const initialSite = await savedSite();

  // New site: an empty page, two records.
  fireEvent.click(button("Sites"));
  fireEvent.click(screen.getByRole("menuitem", { name: "+ New site" }));
  await waitFor(() => expect(document.querySelector("[data-puck-component^='FAQ-']")).toBeNull());
  const second = await savedSite();
  expect(second.id).not.toBe(initialSite.id);
  expect(listSites()).toHaveLength(2);

  // Back to the old site: the block comes back.
  fireEvent.click(button("Sites"));
  const menu = screen.getByRole("menu");
  const old = within(menu)
    .getAllByRole("menuitem")
    .find((m) => !m.textContent?.startsWith("•") && !m.textContent?.startsWith("+") && !m.textContent?.endsWith("…"));
  expect(old).toBeTruthy();
  await act(async () => {
    fireEvent.click(old!);
  });
  await onCanvas("FAQ");
  expect((await savedSite()).id).toBe(initialSite.id);

  // Start from scratch: cancelling does nothing, confirming removes the blocks.
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  selectFromMenu("More", "Start over");
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(document.querySelector("[data-puck-component^='FAQ-']")).toBeTruthy();

  confirm.mockReturnValue(true);
  selectFromMenu("More", "Start over");
  await act(async () => {});
  await waitFor(() => expect(document.querySelector("[data-puck-component^='FAQ-']")).toBeNull());
  const fresh = await savedSite();
  expect(fresh.id).toBe(initialSite.id);
  expect(fresh.pages.every((p) => p.nodes.length === 0)).toBe(true);
  expect(fresh.meta.title).toBe("Untitled site");
});

test("theme: a half-typed colour is not saved and the canvas does not crash (M2, M93)", async () => {
  await openEditor();
  addBlock("CTA");
  await onCanvas("CTA");
  const once = (await savedSite()).tokens.colors.bg;

  fireEvent.click(button("Theme"));
  const panel = (await screen.findByRole("heading", { name: "Theme" })).closest("aside") as HTMLElement;
  const box = within(panel).getByLabelText("Background hex") as HTMLInputElement;

  for (const corrupt of ["#fffff", "white", "#"]) {
    fireEvent.change(box, { target: { value: corrupt } });
    expect(box.value).toBe(corrupt);
    expect(within(panel).getByRole("alert").textContent).toContain("#rrggbb");
  }
  // Let the autosave timer run out.
  await act(() => new Promise((r) => setTimeout(r, 700)));
  expect((await savedSite()).tokens.colors.bg).toBe(once);
  expect(document.querySelector("[data-puck-component^='CTA-']")).not.toBeNull();

  // Leaving the box returns to the last valid value; a valid value is written right away.
  fireEvent.blur(box);
  expect(box.value).toBe(once);
  fireEvent.change(box, { target: { value: "#fafafa" } });
  expect(within(panel).queryByRole("alert")).toBeNull();
  expect((await savedSite()).tokens.colors.bg).toBe("#fafafa");
});

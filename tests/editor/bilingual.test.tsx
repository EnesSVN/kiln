import { expect, test, vi } from "vitest";
import { addBlock, button, openEditor, fireEvent, savedSite, screen, onCanvas, waitFor, within } from "./helpers";

/**
 * Bilingual site, from the editor: adding a second language in Site
 * settings, opening a page's translation, drawing the language switch on
 * the canvas and removing the language.
 */

const openSettings = async () => {
  fireEvent.click(button("Site settings"));
  return (await screen.findByRole("heading", { name: "Site settings" })).closest("aside") as HTMLElement;
};
const pages = () => within(screen.getByRole("heading", { name: "Pages" }).closest("aside") as HTMLElement);

test("adding a second language brings its home page and the language switch; a translation opens; the language is removed", async () => {
  await openEditor();
  addBlock("HeaderMinimal");
  let site = await savedSite();
  expect(site.meta.lang).toBe("en");

  // On a one-language site the language switch shows an explanation on the canvas.
  addBlock("LanguageSwitch");
  expect((await onCanvas("LanguageSwitch")).textContent).toMatch(/only on a site with two languages/);

  // Second language: Turkish.
  const panel = await openSettings();
  const select = within(panel).getByRole("combobox", { name: "Second language" }) as HTMLSelectElement;
  expect([...select.options].map((o) => o.value)).not.toContain("en");
  fireEvent.change(select, { target: { value: "tr" } });
  site = await savedSite();
  expect(site.meta.altLang).toBe("tr");
  expect(site.pages.map((p) => p.slug)).toEqual(["", "tr"]);
  // With a hand-added language switch present, a second one is not added.
  expect(site.pages[0].nodes.filter((n) => n.type === "LanguageSwitch")).toHaveLength(1);
  expect(within(panel).getByText(/Türkçe pages live under \/tr/)).toBeTruthy();

  // The canvas now has links for both languages; the open page is the second language's home page.
  await waitFor(async () => {
    const selector = await onCanvas("LanguageSwitch");
    const visibleLinks = [...selector.querySelectorAll("a")].map((a) => [a.getAttribute("href"), a.getAttribute("lang")]);
    expect(visibleLinks).toEqual([
      ["/", "en"],
      ["/tr", "tr"],
    ]);
  });

  // Adding a page in the site's language and opening its translation.
  fireEvent.click(button("Pages"));
  fireEvent.click(pages().getByRole("button", { name: "Add page" }));
  fireEvent.change(pages().getByLabelText(/^Page title/), { target: { value: "About" } });
  fireEvent.change(pages().getByLabelText(/^Address/), { target: { value: "about" } });
  fireEvent.click(pages().getByRole("button", { name: "Add" }));
  site = await savedSite();
  expect(site.pages.map((p) => p.slug)).toContain("about");

  const line = pages().getByText("About").closest("li") as HTMLElement;
  fireEvent.click(within(line).getByRole("button", { name: "Edit" }));
  fireEvent.click(within(line).getByRole("button", { name: "Create the Türkçe version" }));
  site = await savedSite();
  const translation = site.pages.find((p) => p.slug === "tr/about");
  expect(translation?.translationOf).toBe("about");

  // Removing the language asks for confirmation; once confirmed, that language's pages and the language switch go.
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  const panel2 = await openSettings();
  fireEvent.click(within(panel2).getByRole("button", { name: "Remove Türkçe" }));
  expect(confirm).toHaveBeenCalled();
  site = await savedSite();
  expect(site.meta.altLang).toBeUndefined();
  expect(site.pages.map((p) => p.slug)).toEqual(["", "about"]);
  for (const p of site.pages) expect(p.nodes.some((n) => n.type === "LanguageSwitch")).toBe(false);
  confirm.mockRestore();
});

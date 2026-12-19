import { expect, test, vi } from "vitest";
import { addBlock, button, openEditor, fireEvent, savedSite, screen, onCanvas, waitFor, within } from "./yardimci";

/**
 * İki dilli site, editörden: Site settings'ten ikinci dil ekleme, sayfanın
 * çevirisini açma, dil seçicinin tuvalde çizilmesi ve dili kaldırma.
 */

const openSettings = async () => {
  fireEvent.click(button("Site settings"));
  return (await screen.findByRole("heading", { name: "Site settings" })).closest("aside") as HTMLElement;
};
const pages = () => within(screen.getByRole("heading", { name: "Pages" }).closest("aside") as HTMLElement);

test("ikinci dil eklenince o dilin ana sayfası ve dil seçici geliyor; çeviri açılıyor; dil kaldırılıyor", async () => {
  await openEditor();
  addBlock("HeaderMinimal");
  let site = await savedSite();
  expect(site.meta.lang).toBe("en");

  // Dil seçici tek dilli sitede tuvalde açıklama gösteriyor.
  addBlock("LanguageSwitch");
  expect((await onCanvas("LanguageSwitch")).textContent).toMatch(/only on a site with two languages/);

  // İkinci dil: Türkçe.
  const panel = await openSettings();
  const select = within(panel).getByRole("combobox", { name: "Second language" }) as HTMLSelectElement;
  expect([...select.options].map((o) => o.value)).not.toContain("en");
  fireEvent.change(select, { target: { value: "tr" } });
  site = await savedSite();
  expect(site.meta.altLang).toBe("tr");
  expect(site.pages.map((p) => p.slug)).toEqual(["", "tr"]);
  // Elle eklenmiş dil seçici varken ikinci bir tane eklenmiyor.
  expect(site.pages[0].nodes.filter((n) => n.type === "LanguageSwitch")).toHaveLength(1);
  expect(within(panel).getByText(/Türkçe pages live under \/tr/)).toBeTruthy();

  // Tuvalde artık iki dilin bağlantısı var; açık sayfa ikinci dilin ana sayfası.
  await waitFor(async () => {
    const selector = await onCanvas("LanguageSwitch");
    const visibleLinks = [...selector.querySelectorAll("a")].map((a) => [a.getAttribute("href"), a.getAttribute("lang")]);
    expect(visibleLinks).toEqual([
      ["/", "en"],
      ["/tr", "tr"],
    ]);
  });

  // Sitenin dilinde bir sayfa ekleyip çevirisini açmak.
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

  // Dili kaldırmak onay istiyor; onaylanınca o dilin sayfaları ve dil seçici gidiyor.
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

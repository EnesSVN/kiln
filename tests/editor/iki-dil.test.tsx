import { expect, test, vi } from "vitest";
import { blokEkle, dugme, editoruAc, fireEvent, kayitliSite, screen, tuvalde, waitFor, within } from "./yardimci";

/**
 * İki dilli site, editörden: Site settings'ten ikinci dil ekleme, sayfanın
 * çevirisini açma, dil seçicinin tuvalde çizilmesi ve dili kaldırma.
 */

const ayarlar = async () => {
  fireEvent.click(dugme("Site settings"));
  return (await screen.findByRole("heading", { name: "Site settings" })).closest("aside") as HTMLElement;
};
const sayfalar = () => within(screen.getByRole("heading", { name: "Pages" }).closest("aside") as HTMLElement);

test("ikinci dil eklenince o dilin ana sayfası ve dil seçici geliyor; çeviri açılıyor; dil kaldırılıyor", async () => {
  await editoruAc();
  blokEkle("HeaderMinimal");
  let site = await kayitliSite();
  expect(site.meta.lang).toBe("en");

  // Dil seçici tek dilli sitede tuvalde açıklama gösteriyor.
  blokEkle("LanguageSwitch");
  expect((await tuvalde("LanguageSwitch")).textContent).toMatch(/only on a site with two languages/);

  // İkinci dil: Türkçe.
  const panel = await ayarlar();
  const secim = within(panel).getByRole("combobox", { name: "Second language" }) as HTMLSelectElement;
  expect([...secim.options].map((o) => o.value)).not.toContain("en");
  fireEvent.change(secim, { target: { value: "tr" } });
  site = await kayitliSite();
  expect(site.meta.altLang).toBe("tr");
  expect(site.pages.map((p) => p.slug)).toEqual(["", "tr"]);
  // Elle eklenmiş dil seçici varken ikinci bir tane eklenmiyor.
  expect(site.pages[0].nodes.filter((n) => n.type === "LanguageSwitch")).toHaveLength(1);
  expect(within(panel).getByText(/Türkçe pages live under \/tr/)).toBeTruthy();

  // Tuvalde artık iki dilin bağlantısı var; açık sayfa ikinci dilin ana sayfası.
  await waitFor(async () => {
    const secici = await tuvalde("LanguageSwitch");
    const linkler = [...secici.querySelectorAll("a")].map((a) => [a.getAttribute("href"), a.getAttribute("lang")]);
    expect(linkler).toEqual([
      ["/", "en"],
      ["/tr", "tr"],
    ]);
  });

  // Sitenin dilinde bir sayfa ekleyip çevirisini açmak.
  fireEvent.click(dugme("Pages"));
  fireEvent.click(sayfalar().getByRole("button", { name: "Add page" }));
  fireEvent.change(sayfalar().getByLabelText(/^Page title/), { target: { value: "About" } });
  fireEvent.change(sayfalar().getByLabelText(/^Address/), { target: { value: "about" } });
  fireEvent.click(sayfalar().getByRole("button", { name: "Add" }));
  site = await kayitliSite();
  expect(site.pages.map((p) => p.slug)).toContain("about");

  const satir = sayfalar().getByText("About").closest("li") as HTMLElement;
  fireEvent.click(within(satir).getByRole("button", { name: "Edit" }));
  fireEvent.click(within(satir).getByRole("button", { name: "Create the Türkçe version" }));
  site = await kayitliSite();
  const ceviri = site.pages.find((p) => p.slug === "tr/about");
  expect(ceviri?.translationOf).toBe("about");

  // Dili kaldırmak onay istiyor; onaylanınca o dilin sayfaları ve dil seçici gidiyor.
  const onay = vi.spyOn(window, "confirm").mockReturnValue(true);
  const panel2 = await ayarlar();
  fireEvent.click(within(panel2).getByRole("button", { name: "Remove Türkçe" }));
  expect(onay).toHaveBeenCalled();
  site = await kayitliSite();
  expect(site.meta.altLang).toBeUndefined();
  expect(site.pages.map((p) => p.slug)).toEqual(["", "about"]);
  for (const p of site.pages) expect(p.nodes.some((n) => n.type === "LanguageSwitch")).toBe(false);
  onay.mockRestore();
});

import { expect, test, vi } from "vitest";
import type { Site } from "@/lib/types";
import { blokEkle, dugme, editoruAc, fireEvent, kayitliSite, screen, within } from "./yardimci";

const menu = (site: Site, slug: string) =>
  (site.pages.find((p) => p.slug === slug)?.nodes.find((n) => n.type === "HeaderMinimal")?.props.links ?? []) as {
    label: string;
    href: string;
  }[];

const panel = () => within(screen.getByRole("heading", { name: "Pages" }).closest("aside") as HTMLElement);

function sayfaEkle(baslik: string, slug: string, menuye = true) {
  fireEvent.click(panel().getByRole("button", { name: "Add page" }));
  fireEvent.change(panel().getByLabelText(/^Page title/), { target: { value: baslik } });
  fireEvent.change(panel().getByLabelText(/^Address/), { target: { value: slug } });
  const kutu = panel().getByLabelText(/^Add a link to the top menu/) as HTMLInputElement;
  if (kutu.checked !== menuye) fireEvent.click(kutu);
  fireEvent.click(panel().getByRole("button", { name: "Add" }));
}

test("sayfa ekleme, adres değiştirme, sıralama ve silme", async () => {
  await editoruAc();
  blokEkle("HeaderMinimal");
  blokEkle("FAQ");
  fireEvent.click(dugme("Pages"));

  sayfaEkle("Hakkımızda", "hakkimizda");
  let site = await kayitliSite();
  expect(site.pages.map((p) => p.slug)).toEqual(["", "hakkimizda"]);
  // Yeni sayfa açıldı; ortak üst menü ona da geldi, menüde bağlantısı var.
  expect(panel().getByRole("button", { current: "page" }).textContent).toContain("Hakkımızda");
  expect(site.pages[1].nodes.map((n) => n.type)).toEqual(["HeaderMinimal"]);
  for (const slug of ["", "hakkimizda"]) expect(menu(site, slug).map((l) => l.href)).toContain("/hakkimizda");

  // Yeni sayfada eklenen blok yalnızca ona gidiyor.
  blokEkle("Contact");
  site = await kayitliSite();
  expect(site.pages[1].nodes.map((n) => n.type)).toEqual(["HeaderMinimal", "Contact"]);
  expect(site.pages[0].nodes.map((n) => n.type)).toEqual(["HeaderMinimal", "FAQ"]);

  // Adres değişince menüdeki bağlantı da değişiyor.
  const satir = panel().getByText("Hakkımızda").closest("li") as HTMLElement;
  fireEvent.click(within(satir).getByRole("button", { name: "Edit" }));
  fireEvent.change(within(satir).getByLabelText(/^Address/), { target: { value: "biz" } });
  fireEvent.click(within(satir).getByRole("button", { name: "Save" }));
  site = await kayitliSite();
  expect(site.pages[1].slug).toBe("biz");
  for (const slug of ["", "biz"]) {
    expect(menu(site, slug).map((l) => l.href)).toContain("/biz");
    expect(menu(site, slug).map((l) => l.href)).not.toContain("/hakkimizda");
  }

  // Geçersiz adres kaydedilmiyor.
  sayfaEkle("Ters", "Büyük Harf");
  expect(panel().getByText(/Use only lower-case letters/)).toBeTruthy();
  fireEvent.click(panel().getByRole("button", { name: "Cancel" }));

  // Sıralama: ana sayfa hep başta.
  sayfaEkle("İletişim", "iletisim");
  const iletisim = panel().getByText("İletişim").closest("li") as HTMLElement;
  fireEvent.click(within(iletisim).getByRole("button", { name: "Move up" }));
  site = await kayitliSite();
  expect(site.pages.map((p) => p.slug)).toEqual(["", "iletisim", "biz"]);
  const ilk = panel().getByText("İletişim").closest("li") as HTMLElement;
  expect((within(ilk).getByRole("button", { name: "Move up" }) as HTMLButtonElement).disabled).toBe(true);

  // Silme onay istiyor; vazgeçilirse bir şey olmuyor.
  const onay = vi.spyOn(window, "confirm").mockReturnValueOnce(false);
  const biz = panel().getByText("Hakkımızda").closest("li") as HTMLElement;
  fireEvent.click(within(biz).getByRole("button", { name: "Edit" }));
  fireEvent.click(within(biz).getByRole("button", { name: "Delete page" }));
  expect(onay).toHaveBeenCalled();
  expect((await kayitliSite()).pages).toHaveLength(3);

  onay.mockReturnValueOnce(true);
  fireEvent.click(within(biz).getByRole("button", { name: "Delete page" }));
  site = await kayitliSite();
  expect(site.pages.map((p) => p.slug)).toEqual(["", "iletisim"]);
  // Silinen sayfanın menü bağlantısı da gitti.
  for (const slug of ["", "iletisim"]) expect(menu(site, slug).map((l) => l.href)).not.toContain("/biz");

  // Ana sayfaya dönünce tuvalde onun blokları var.
  fireEvent.click(panel().getByText("Home"));
  expect(document.querySelector("[data-puck-component^='FAQ-']")).toBeTruthy();
  expect(document.querySelector("[data-puck-component^='Contact-']")).toBeNull();
});

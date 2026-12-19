import { expect, test, vi } from "vitest";
import type { Site } from "@/lib/types";
import { addBlock, button, openEditor, fireEvent, savedSite, screen, within } from "./yardimci";

const menu = (site: Site, slug: string) =>
  (site.pages.find((p) => p.slug === slug)?.nodes.find((n) => n.type === "HeaderMinimal")?.props.links ?? []) as {
    label: string;
    href: string;
  }[];

const panel = () => within(screen.getByRole("heading", { name: "Pages" }).closest("aside") as HTMLElement);

function addPage(title: string, slug: string, addToMenu = true) {
  fireEvent.click(panel().getByRole("button", { name: "Add page" }));
  fireEvent.change(panel().getByLabelText(/^Page title/), { target: { value: title } });
  fireEvent.change(panel().getByLabelText(/^Address/), { target: { value: slug } });
  const box = panel().getByLabelText(/^Add a link to the top menu/) as HTMLInputElement;
  if (box.checked !== addToMenu) fireEvent.click(box);
  fireEvent.click(panel().getByRole("button", { name: "Add" }));
}

test("sayfa ekleme, adres değiştirme, sıralama ve silme", async () => {
  await openEditor();
  addBlock("HeaderMinimal");
  addBlock("FAQ");
  fireEvent.click(button("Pages"));

  addPage("Hakkımızda", "hakkimizda");
  let site = await savedSite();
  expect(site.pages.map((p) => p.slug)).toEqual(["", "hakkimizda"]);
  // Yeni sayfa açıldı; ortak üst menü ona da geldi, menüde bağlantısı var.
  expect(panel().getByRole("button", { current: "page" }).textContent).toContain("Hakkımızda");
  expect(site.pages[1].nodes.map((n) => n.type)).toEqual(["HeaderMinimal"]);
  for (const slug of ["", "hakkimizda"]) expect(menu(site, slug).map((l) => l.href)).toContain("/hakkimizda");

  // Yeni sayfada eklenen blok yalnızca ona gidiyor.
  addBlock("Contact");
  site = await savedSite();
  expect(site.pages[1].nodes.map((n) => n.type)).toEqual(["HeaderMinimal", "Contact"]);
  expect(site.pages[0].nodes.map((n) => n.type)).toEqual(["HeaderMinimal", "FAQ"]);

  // Adres değişince menüdeki bağlantı da değişiyor.
  const line = panel().getByText("Hakkımızda").closest("li") as HTMLElement;
  fireEvent.click(within(line).getByRole("button", { name: "Edit" }));
  fireEvent.change(within(line).getByLabelText(/^Address/), { target: { value: "biz" } });
  fireEvent.click(within(line).getByRole("button", { name: "Save" }));
  site = await savedSite();
  expect(site.pages[1].slug).toBe("biz");
  for (const slug of ["", "biz"]) {
    expect(menu(site, slug).map((l) => l.href)).toContain("/biz");
    expect(menu(site, slug).map((l) => l.href)).not.toContain("/hakkimizda");
  }

  // Geçersiz adres kaydedilmiyor.
  addPage("Ters", "Büyük Harf");
  expect(panel().getByText(/Use only lower-case letters/)).toBeTruthy();
  fireEvent.click(panel().getByRole("button", { name: "Cancel" }));

  // Sıralama: ana sayfa hep başta.
  addPage("İletişim", "iletisim");
  const contact = panel().getByText("İletişim").closest("li") as HTMLElement;
  fireEvent.click(within(contact).getByRole("button", { name: "Move up" }));
  site = await savedSite();
  expect(site.pages.map((p) => p.slug)).toEqual(["", "iletisim", "biz"]);
  const first = panel().getByText("İletişim").closest("li") as HTMLElement;
  expect((within(first).getByRole("button", { name: "Move up" }) as HTMLButtonElement).disabled).toBe(true);

  // Silme onay istiyor; vazgeçilirse bir şey olmuyor.
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false);
  const aboutItem = panel().getByText("Hakkımızda").closest("li") as HTMLElement;
  fireEvent.click(within(aboutItem).getByRole("button", { name: "Edit" }));
  fireEvent.click(within(aboutItem).getByRole("button", { name: "Delete page" }));
  expect(confirm).toHaveBeenCalled();
  expect((await savedSite()).pages).toHaveLength(3);

  confirm.mockReturnValueOnce(true);
  fireEvent.click(within(aboutItem).getByRole("button", { name: "Delete page" }));
  site = await savedSite();
  expect(site.pages.map((p) => p.slug)).toEqual(["", "iletisim"]);
  // Silinen sayfanın menü bağlantısı da gitti.
  for (const slug of ["", "iletisim"]) expect(menu(site, slug).map((l) => l.href)).not.toContain("/biz");

  // Ana sayfaya dönünce tuvalde onun blokları var.
  fireEvent.click(panel().getByText("Home"));
  expect(document.querySelector("[data-puck-component^='FAQ-']")).toBeTruthy();
  expect(document.querySelector("[data-puck-component^='Contact-']")).toBeNull();
});

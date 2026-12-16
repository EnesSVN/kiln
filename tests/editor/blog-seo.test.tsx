import { expect, test } from "vitest";
import { blokEkle, dugme, editoruAc, fireEvent, kayitliSite, screen, within } from "./yardimci";

const panel = () => within(screen.getByRole("heading", { name: "Pages" }).closest("aside") as HTMLElement);

function yaziEkle(baslik: string, tarih: string, ozet: string) {
  fireEvent.click(panel().getByRole("button", { name: "Add page" }));
  fireEvent.change(panel().getByLabelText(/^Page title/), { target: { value: baslik } });
  fireEvent.change(panel().getByLabelText(/^Description/), { target: { value: ozet } });
  fireEvent.click(panel().getByLabelText(/^Blog post/));
  // Yazılar menüye eklenmiyor.
  expect((panel().getByLabelText(/^Add a link to the top menu/) as HTMLInputElement).checked).toBe(false);
  fireEvent.change(panel().getByLabelText(/^Publication date/), { target: { value: tarih } });
  fireEvent.click(panel().getByRole("button", { name: "Add" }));
}

test("blog yazısı ekleniyor, listede en yenisi üstte görünüyor", async () => {
  await editoruAc();
  blokEkle("HeaderMinimal");
  blokEkle("BlogList");
  fireEvent.click(dugme("Pages"));

  yaziEkle("Eski yazı", "2026-01-05", "Eskinin özeti");
  // Yeni yazı sayfası yazı başlığı ve yazı metniyle açılıyor; tuvalde yazının kendisi.
  let site = await kayitliSite();
  const eski = site.pages.find((p) => p.slug === "eski-yazi");
  expect(eski?.post).toEqual({ date: "2026-01-05" });
  expect(eski?.nodes.map((n) => n.type)).toEqual(["HeaderMinimal", "PostHeader", "Article"]);
  const bas = document.querySelector("[data-puck-component^='PostHeader-']") as HTMLElement;
  expect(within(bas).getByRole("heading", { level: 1 }).textContent).toBe("Eski yazı");
  expect(within(bas).getByText("Eskinin özeti")).toBeTruthy();
  // Geri bağlantısı listenin olduğu sayfaya gidiyor.
  expect(eski?.nodes[1].props.backLink).toEqual({ label: "All posts", href: "/" });
  // Menüde yazıya bağlantı yok.
  const links = site.pages[0].nodes[0].props.links as { href: string }[];
  expect(links.map((l) => l.href)).not.toContain("/eski-yazi");

  fireEvent.click(panel().getByText("Home"));
  yaziEkle("Yeni yazı", "2026-03-01", "Yeninin özeti");
  fireEvent.click(panel().getByText("Home"));

  // Ana sayfadaki liste iki yazıyı yeni olandan başlayarak gösteriyor.
  const liste = document.querySelector("[data-puck-component^='BlogList-']") as HTMLElement;
  const basliklar = within(liste).getAllByRole("link").map((a) => a.textContent);
  expect(basliklar.filter((b) => b === "Eski yazı" || b === "Yeni yazı")).toEqual(["Yeni yazı", "Eski yazı"]);
  expect(within(liste).getByText("Yeninin özeti")).toBeTruthy();

  // Panelde yazı işareti.
  expect(panel().getByText("Eski yazı").closest("button")?.textContent).toContain("post");

  // Yazı olmaktan çıkarınca tarih gidiyor, listeden düşüyor.
  const satir = panel().getByText("Eski yazı").closest("li") as HTMLElement;
  fireEvent.click(within(satir).getByRole("button", { name: "Edit" }));
  fireEvent.click(within(satir).getByLabelText(/^Blog post/));
  fireEvent.click(within(satir).getByRole("button", { name: "Save" }));
  site = await kayitliSite();
  expect(site.pages.find((p) => p.slug === "eski-yazi")?.post).toBeUndefined();
  const liste2 = document.querySelector("[data-puck-component^='BlogList-']") as HTMLElement;
  expect(within(liste2).queryByText("Eski yazı")).toBeNull();
});

test("sayfanın arama başlığı, paylaşım görseli ve gizleme ayarı kaydediliyor", async () => {
  await editoruAc();
  blokEkle("HeroText");
  fireEvent.click(dugme("Pages"));
  fireEvent.click(panel().getByRole("button", { name: "Add page" }));
  fireEvent.change(panel().getByLabelText(/^Page title/), { target: { value: "Fiyatlar" } });
  fireEvent.click(panel().getByRole("button", { name: "Add" }));

  const satir = panel().getByText("Fiyatlar").closest("li") as HTMLElement;
  fireEvent.click(within(satir).getByRole("button", { name: "Edit" }));
  const baslik = within(satir).getByLabelText(/^Search title/) as HTMLInputElement;
  // Boş alanın yerine ne kullanılacağı gri yazıyla görünüyor.
  expect(baslik.placeholder).toBe("Fiyatlar | Untitled site");
  fireEvent.change(baslik, { target: { value: "Fiyat listesi 2026" } });
  fireEvent.change(within(satir).getByLabelText(/^Description/), { target: { value: "Tüm fiyatlar" } });
  fireEvent.change(within(satir).getByLabelText(/^Share image/), { target: { value: "/kapak.jpg" } });
  fireEvent.click(within(satir).getByLabelText(/^Hide from search engines/));
  fireEvent.click(within(satir).getByRole("button", { name: "Save" }));

  const site = await kayitliSite();
  const p = site.pages.find((x) => x.slug === "fiyatlar");
  expect(p).toMatchObject({
    seoTitle: "Fiyat listesi 2026",
    description: "Tüm fiyatlar",
    ogImage: "/kapak.jpg",
    noindex: true,
  });

  // Ana sayfa gizlenemiyor ve adresi değiştirilemiyor.
  const ana = panel().getByText("Home").closest("li") as HTMLElement;
  fireEvent.click(within(ana).getByRole("button", { name: "Edit" }));
  expect(within(ana).queryByLabelText(/^Hide from search engines/)).toBeNull();
  expect((within(ana).getByLabelText(/^Address/) as HTMLInputElement).disabled).toBe(true);
});

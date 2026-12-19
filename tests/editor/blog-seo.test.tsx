import { expect, test } from "vitest";
import { addBlock, button, openEditor, fireEvent, savedSite, screen, within } from "./helpers";

const panel = () => within(screen.getByRole("heading", { name: "Pages" }).closest("aside") as HTMLElement);

function addPost(title: string, dateText: string, summary: string) {
  fireEvent.click(panel().getByRole("button", { name: "Add page" }));
  fireEvent.change(panel().getByLabelText(/^Page title/), { target: { value: title } });
  fireEvent.change(panel().getByLabelText(/^Description/), { target: { value: summary } });
  fireEvent.click(panel().getByLabelText(/^Blog post/));
  // Posts are not added to the menu.
  expect((panel().getByLabelText(/^Add a link to the top menu/) as HTMLInputElement).checked).toBe(false);
  fireEvent.change(panel().getByLabelText(/^Publication date/), { target: { value: dateText } });
  fireEvent.click(panel().getByRole("button", { name: "Add" }));
}

test("blog yazısı ekleniyor, listede en yenisi üstte görünüyor", async () => {
  await openEditor();
  addBlock("HeaderMinimal");
  addBlock("BlogList");
  fireEvent.click(button("Pages"));

  addPost("Eski yazı", "2026-01-05", "Eskinin özeti");
  // A new post page opens with a post header and post text; the canvas shows the post itself.
  let site = await savedSite();
  const old = site.pages.find((p) => p.slug === "eski-yazi");
  expect(old?.post).toEqual({ date: "2026-01-05" });
  expect(old?.nodes.map((n) => n.type)).toEqual(["HeaderMinimal", "PostHeader", "Article"]);
  const start = document.querySelector("[data-puck-component^='PostHeader-']") as HTMLElement;
  expect(within(start).getByRole("heading", { level: 1 }).textContent).toBe("Eski yazı");
  expect(within(start).getByText("Eskinin özeti")).toBeTruthy();
  // The back link goes to the page the list is on.
  expect(old?.nodes[1].props.backLink).toEqual({ label: "All posts", href: "/" });
  // No link to the post in the menu.
  const links = site.pages[0].nodes[0].props.links as { href: string }[];
  expect(links.map((l) => l.href)).not.toContain("/eski-yazi");

  fireEvent.click(panel().getByText("Home"));
  addPost("Yeni yazı", "2026-03-01", "Yeninin özeti");
  fireEvent.click(panel().getByText("Home"));

  // The list on the home page shows both posts, newest first.
  const list = document.querySelector("[data-puck-component^='BlogList-']") as HTMLElement;
  const headers = within(list).getAllByRole("link").map((a) => a.textContent);
  expect(headers.filter((b) => b === "Eski yazı" || b === "Yeni yazı")).toEqual(["Yeni yazı", "Eski yazı"]);
  expect(within(list).getByText("Yeninin özeti")).toBeTruthy();

  // The post mark in the panel.
  expect(panel().getByText("Eski yazı").closest("button")?.textContent).toContain("post");

  // When it stops being a post, the date goes and it drops off the list.
  const line = panel().getByText("Eski yazı").closest("li") as HTMLElement;
  fireEvent.click(within(line).getByRole("button", { name: "Edit" }));
  fireEvent.click(within(line).getByLabelText(/^Blog post/));
  fireEvent.click(within(line).getByRole("button", { name: "Save" }));
  site = await savedSite();
  expect(site.pages.find((p) => p.slug === "eski-yazi")?.post).toBeUndefined();
  const list2 = document.querySelector("[data-puck-component^='BlogList-']") as HTMLElement;
  expect(within(list2).queryByText("Eski yazı")).toBeNull();
});

test("sayfanın arama başlığı, paylaşım görseli ve gizleme ayarı kaydediliyor", async () => {
  await openEditor();
  addBlock("HeroText");
  fireEvent.click(button("Pages"));
  fireEvent.click(panel().getByRole("button", { name: "Add page" }));
  fireEvent.change(panel().getByLabelText(/^Page title/), { target: { value: "Fiyatlar" } });
  fireEvent.click(panel().getByRole("button", { name: "Add" }));

  const line = panel().getByText("Fiyatlar").closest("li") as HTMLElement;
  fireEvent.click(within(line).getByRole("button", { name: "Edit" }));
  const title = within(line).getByLabelText(/^Search title/) as HTMLInputElement;
  // What will be used in place of an empty field shows in grey text.
  expect(title.placeholder).toBe("Fiyatlar | Untitled site");
  fireEvent.change(title, { target: { value: "Fiyat listesi 2026" } });
  fireEvent.change(within(line).getByLabelText(/^Description/), { target: { value: "Tüm fiyatlar" } });
  fireEvent.change(within(line).getByLabelText(/^Share image/), { target: { value: "/kapak.jpg" } });
  fireEvent.click(within(line).getByLabelText(/^Hide from search engines/));
  fireEvent.click(within(line).getByRole("button", { name: "Save" }));

  const site = await savedSite();
  const p = site.pages.find((x) => x.slug === "fiyatlar");
  expect(p).toMatchObject({
    seoTitle: "Fiyat listesi 2026",
    description: "Tüm fiyatlar",
    ogImage: "/kapak.jpg",
    noindex: true,
  });

  // The home page cannot be hidden and its address cannot be changed.
  const home = panel().getByText("Home").closest("li") as HTMLElement;
  fireEvent.click(within(home).getByRole("button", { name: "Edit" }));
  expect(within(home).queryByLabelText(/^Hide from search engines/)).toBeNull();
  expect((within(home).getByLabelText(/^Address/) as HTMLInputElement).disabled).toBe(true);
});

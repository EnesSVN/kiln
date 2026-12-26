import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { expect, test } from "vitest";
import { About } from "@/blocks/About/About";
import { Contact, visibleExtraFields } from "@/blocks/Contact/Contact";
import { Features } from "@/blocks/Features/Features";
import { Footer } from "@/blocks/Footer/Footer";
import { HeroSplit } from "@/blocks/Hero/HeroSplit";
import { PriceList } from "@/blocks/PriceList/PriceList";
import { Team } from "@/blocks/Team/Team";
import { Testimonials } from "@/blocks/Testimonials/Testimonials";
import { ratioClass, ratioSize } from "@/lib/image-ratio";

const html = (el: ReactElement) => {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(el);
  return container;
};
const photo = (alt = "A photo") => ({ src: "/demo/x.jpg", alt });

test("image ratio: a known ratio gives its class and size; anything else falls back", () => {
  expect(ratioClass("1/1", "16/9")).toBe("aspect-square");
  expect(ratioClass("2/1", "16/9")).toBe("aspect-[16/9]");
  expect(ratioClass(undefined, "4/5")).toBe("aspect-[4/5]");
  expect(ratioSize("3/4", "16/9", 600)).toEqual({ width: 600, height: 800 });
});

test("HeroSplit: image on the left, its ratio, and a second button", () => {
  const c = html(
    <HeroSplit
      title="Title"
      image={photo()}
      imagePosition="left"
      imageRatio="1/1"
      cta={{ label: "Call", href: "#contact" }}
      secondaryCta={{ label: "Prices", href: "#prices" }}
    />,
  );
  const img = c.querySelector("img")!;
  expect(img.className).toContain("aspect-square");
  expect(img.getAttribute("height")).toBe(img.getAttribute("width"));
  expect(img.closest("[class*='md:order-1']")).not.toBeNull();
  expect([...c.querySelectorAll("a")].map((a) => a.textContent)).toEqual(["Call", "Prices"]);
  // Without the new props it is the block it was before: image right, 16/9, one button.
  const old = html(<HeroSplit title="Title" image={photo()} cta={{ label: "Call", href: "#contact" }} />);
  expect(old.querySelector("img")!.className).toContain("aspect-[16/9]");
  expect(old.querySelector("[class*='md:order-1']")).toBeNull();
  expect(old.querySelectorAll("a")).toHaveLength(1);
});

test("About, Features and Team follow the chosen ratio and side", () => {
  expect(html(<About image={photo()} imageRatio="3/2" />).querySelector("img")!.className).toContain("aspect-[3/2]");
  const items = [
    { title: "A", text: "a", image: photo() },
    { title: "B", text: "b", image: photo() },
  ];
  // "right": no row puts its image first; by default the second row does.
  expect(html(<Features items={items} imagePosition="right" />).querySelectorAll("[class*='md:order-1']")).toHaveLength(0);
  expect(html(<Features items={items} />).querySelectorAll("[class*='md:order-1']")).toHaveLength(1);
  expect(html(<Features items={items} imagePosition="left" />).querySelectorAll("[class*='md:order-1']")).toHaveLength(2);
  expect(html(<Features items={items} imageRatio="16/9" />).querySelector("img")!.className).toContain("aspect-[16/9]");
  const team = html(<Team members={[{ name: "Ayşe", image: photo() }]} imageRatio="3/4" />);
  expect(team.querySelector("img")!.className).toContain("aspect-[3/4]");
});

test("Testimonials: stars with a spoken rating, and a photo read with the name", () => {
  const c = html(
    <Testimonials
      lang="tr"
      items={[
        { quote: "Çok iyi", author: "Hakan Öz", rating: 4, photo: photo("") },
        { quote: "Fena değil", author: "Sevil", rating: 9 },
      ]}
    />,
  );
  expect(c.textContent).toContain("★★★★☆");
  expect(c.textContent).toContain("5 üzerinden 4 puan");
  // An out-of-range rating shows nothing.
  expect(c.textContent!.match(/★/g)).toHaveLength(4);
  expect(c.querySelector("img")!.getAttribute("alt")).toBe("Hakan Öz");
});

test("Footer: more link columns, and the empty ones are left out", () => {
  const c = html(
    <Footer
      about={{ title: "", text: "" }}
      links={{ title: "Menu", items: [{ label: "Home", href: "/" }] }}
      moreColumns={[
        { title: "Legal", items: [{ label: "Privacy", href: "/privacy" }] },
        { title: "", items: [] },
      ]}
      contact={{ title: "" }}
    />,
  );
  expect([...c.querySelectorAll("h2")].map((h) => h.textContent)).toEqual(["Menu", "Legal"]);
  expect(c.querySelector("a[href='/privacy']")).not.toBeNull();
});

test("Contact: an extra field's key can be fixed, and two fields never share one", () => {
  expect(
    visibleExtraFields(
      [
        { label: "Kişi sayısı", key: "guests" },
        { label: "Not" },
        { label: "Not" },
        { label: "Mesaj" },
        { label: "عنوان" },
        { label: "عنوان" },
      ],
      ["isim", "telefon", "mesaj"],
    ).map((f) => f.name),
  ).toEqual(["guests", "not", "not-2", "mesaj-2", "field", "field-2"]);
});

test("Contact: a typed key a form service reads is sent as typed", () => {
  expect(
    visibleExtraFields([
      { label: "Reply to", key: "_replyto" },
      { label: "First name", key: "firstName" },
      { label: "Kişi", key: "Kişi Sayısı" },
      { label: "Trap", key: "_gotcha" },
      { label: "Full name", key: "Name" },
    ], ["name"]).map((f) => f.name),
  ).toEqual(["_replyto", "firstName", "kisi-sayisi", "gotcha", "Name-2"]);
});

test("Contact: extra fields get a safe key, a type and a required flag", () => {
  expect(visibleExtraFields([{ label: "Kişi sayısı", type: "number" }, { label: "  " }, { label: "Not", type: "bad" }])).toEqual([
    { label: "Kişi sayısı", name: "kisi-sayisi", type: "number", required: false },
    { label: "Not", name: "not", type: "text", required: false },
  ]);
  const c = html(
    <Contact
      email="a@b.co"
      contact={{}}
      extraFields={[
        { label: "E-posta adresi", type: "email", required: true },
        { label: "Notlar", type: "textarea" },
      ]}
    />,
  );
  const email = c.querySelector("input[name='e-posta-adresi']") as HTMLInputElement;
  expect(email.type).toBe("email");
  expect(email.required).toBe(true);
  expect(c.querySelector("textarea[name='notlar']")).not.toBeNull();
});

test("PriceList: consecutive items with the same category share one heading", () => {
  const c = html(
    <PriceList
      items={[
        { name: "Tea", price: "1", category: "Hot" },
        { name: "Coffee", price: "2", category: "Hot" },
        { name: "Juice", price: "3", category: "Cold", image: photo("Orange juice") },
        { name: "Water", price: "1" },
      ]}
    />,
  );
  expect([...c.querySelectorAll("h3")].map((h) => h.textContent)).toEqual(["Hot", "Cold"]);
  expect(c.querySelectorAll("ul")).toHaveLength(3);
  expect(c.querySelector("img")!.getAttribute("alt")).toBe("Orange juice");
});

test("Columns: renders the saved blocks in each column and keeps an empty column in its place", async () => {
  const { Columns } = await import("@/blocks/Columns/Columns");
  const c = html(
    <Columns
      count={3}
      lang="tr"
      col1={[
        { id: "h", type: "Heading", props: { text: "Neden biz?", level: "h3" } },
        { id: "b", type: "Button", props: { label: "Ara", href: "#iletisim" } },
      ]}
      col2={[]}
      col3={[{ id: "i", type: "Picture", props: { image: photo("Ekip"), imageRatio: "1/1" } }]}
      col4={[{ id: "x", type: "Heading", props: { text: "Hidden" } }]}
    />,
  );
  const grid = c.querySelector("[class*='md:grid-cols-3']")!;
  expect(grid.children).toHaveLength(3);
  expect(grid.children[0].querySelector("h3")!.textContent).toBe("Neden biz?");
  expect(grid.children[1].children).toHaveLength(0);
  expect(grid.children[2].querySelector("img")!.className).toContain("aspect-square");
  expect(c.textContent).not.toContain("Hidden");
  // A child block's appearance gets its wrapper, as on the page.
  const styled = html(
    <Columns col1={[{ id: "p", type: "Paragraph", props: { text: "Metin", appearance: { align: "center" } } }]} />,
  );
  expect(styled.querySelector("[data-align='center'] p")!.textContent).toBe("Metin");
});

test("Columns: in the editor each column is the drop zone it is given", async () => {
  const { Columns } = await import("@/blocks/Columns/Columns");
  const Zone = ({ className }: { className?: string }) => <div data-zone className={className} />;
  const c = html(<Columns col1={Zone} col2={Zone} />);
  expect(c.querySelectorAll("[data-zone]")).toHaveLength(2);
});

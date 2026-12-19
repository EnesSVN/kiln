import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { BlogList } from "@/blocks/Blog/BlogList";

// M16: Kart düzeninde kart overflow-hidden; bütün kartı kaplayan bağlantı
// katmanının (::after) odak çerçevesi dışa çizilirse tamamen kırpılıyor.
// Çerçeve içe çizilmeli (eksi outline-offset). jsdom çizim yapmadığı için
// sınıflar denetleniyor; gerçek derlemedeki CSS verify:export'ta görüldü.

const posts = [
  { slug: "a", href: "/a", title: "Birinci yazı", date: "2026-12-01", cover: { src: "/a.webp", alt: "Kapak" } },
  { slug: "b", href: "/b", title: "İkinci yazı", date: "2026-12-02" },
];

test.each(["grid", "list"] as const)("M16: %s düzeninde odak çerçevesi kırpılmayacak yerde", (layout) => {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(<BlogList title="Blog" layout={layout} posts={posts} />);
  for (const a of container.querySelectorAll("li a")) {
    const classes = a.className.split(/\s+/);
    // Bağlantı bütün kartı kaplıyor ve odakta ::after'a çerçeve çiziyor.
    expect(classes).toContain("after:inset-0");
    expect(classes).toContain("focus-visible:after:outline-2");
    const card = a.closest("li")!;
    if (card.className.split(/\s+/).includes("overflow-hidden")) {
      expect(classes, "kırpan kartta çerçeve içe çizilmeli").toContain("focus-visible:after:-outline-offset-2");
    }
  }
  if (layout === "grid") expect(container.querySelector("li")!.className).toContain("overflow-hidden");
});

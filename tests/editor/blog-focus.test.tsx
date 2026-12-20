import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { BlogList } from "@/blocks/Blog/BlogList";

// M16: in the card layout the card is overflow-hidden; if the focus ring of
// the link layer covering the whole card (::after) is drawn outside, it is
// clipped completely. The ring must be drawn inside (negative
// outline-offset). jsdom does no drawing, so the classes are checked; the
// CSS in the real build was seen in verify:export.

const posts = [
  { slug: "a", href: "/a", title: "Birinci yazı", date: "2026-12-01", cover: { src: "/a.webp", alt: "Kapak" } },
  { slug: "b", href: "/b", title: "İkinci yazı", date: "2026-12-02" },
];

test.each(["grid", "list"] as const)("M16: in the %s layout the focus ring sits where it is not clipped", (layout) => {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(<BlogList title="Blog" layout={layout} posts={posts} />);
  for (const a of container.querySelectorAll("li a")) {
    const classes = a.className.split(/\s+/);
    // The link covers the whole card and draws a ring on ::after when focused.
    expect(classes).toContain("after:inset-0");
    expect(classes).toContain("focus-visible:after:outline-2");
    const card = a.closest("li")!;
    if (card.className.split(/\s+/).includes("overflow-hidden")) {
      expect(classes, "on a clipping card the ring must be drawn inside").toContain("focus-visible:after:-outline-offset-2");
    }
  }
  if (layout === "grid") expect(container.querySelector("li")!.className).toContain("overflow-hidden");
});

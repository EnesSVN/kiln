import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { blocks } from "@/blocks";
import type { Animation, PostSummary } from "@/lib/types";
import { createPuckConfig } from "@/puck/config";

/*
  List blocks (those using staggerProps) must be able to open their items
  on every trigger. The published CSS hides every animated element with
  `.js [data-anim]`; there are two ways to show it: the element's own
  data-trigger="load" animation, or data-visible on an ancestor carrying
  data-trigger="scroll". Without either, the element never shows.
  */
const LIST_BLOCKS = [
  "Gallery",
  "Team",
  "Pricing",
  "Steps",
  "FAQ",
  "Stats",
  "Services",
  "Testimonials",
  "BlogList",
  "Features",
  "LogoStrip",
  "PriceList",
];

const POSTS: PostSummary[] = [
  { slug: "a", href: "/a", title: "Birinci yazı", date: "2026-03-14" },
  { slug: "b", href: "/b", title: "İkinci yazı", date: "2026-02-01" },
];

const config = createPuckConfig("tr", "tr");

function renderAnimated(type: string, trigger: Animation["trigger"]) {
  const Block = blocks[type];
  const animation: Animation = {
    type: "slide-up",
    duration: 500,
    delay: 0,
    trigger,
    once: true,
    splitBy: "none",
    stagger: 60,
  };
  const props = { ...(config.components[type]?.defaultProps ?? {}), animation };
  const html = renderToStaticMarkup(<Block id="b1" {...props} posts={POSTS} lang="tr" />);
  const container = document.createElement("div");
  container.innerHTML = html;
  return container;
}

for (const type of LIST_BLOCKS) {
  test(`${type}: on the "On page load" trigger every item opens with its own animation`, () => {
    const container = renderAnimated(type, "load");
    const items = [...container.querySelectorAll("[data-anim]")];
    expect(items.length, "no animated element").toBeGreaterThan(1);
    for (const el of items) expect(el.getAttribute("data-trigger"), el.outerHTML.slice(0, 80)).toBe("load");
  });

  test(`${type}: on the scroll trigger the items depend on the observed container above`, () => {
    const container = renderAnimated(type, "scroll");
    for (const el of container.querySelectorAll("[data-anim]")) {
      expect(el.closest("[data-trigger='scroll']"), el.outerHTML.slice(0, 80)).not.toBeNull();
    }
  });
}

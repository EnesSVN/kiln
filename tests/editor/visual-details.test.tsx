import { readFileSync } from "node:fs";
import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { PostHeader } from "@/blocks/Blog/PostHeader";
import { Features } from "@/blocks/Features/Features";
import { Gallery } from "@/blocks/Gallery/Gallery";
import { HeroSplit } from "@/blocks/Hero/HeroSplit";
import { Media, gridSizes } from "@/lib/Media";
import { aboutConfig } from "@/puck/about.config";
import { postHeaderConfig } from "@/puck/blog.config";
import { contactConfig } from "@/puck/contact.config";
import { featuresConfig } from "@/puck/features.config";
import { headerCenteredConfig } from "@/puck/header-centered.config";
import { servicesConfig } from "@/puck/services.config";

/**
 * Step 27b: image sizes, the zig-zag layout, the empty image box, the
 * post header block and the default content.
 */

const withSource = (src: string) => ({
  src,
  alt: "",
  sources: [
    { src: `${src}-480`, w: 480 },
    { src: `${src}-960`, w: 960 },
    { src: `${src}-1600`, w: 1600 },
  ],
});

test("M76: grid images ask for full width on a phone", () => {
  expect(gridSizes(3).endsWith(", 100vw")).toBe(true);
  expect(gridSizes(3)).toContain("(min-width: 1200px) 400px");
  expect(gridSizes(4)).toContain("(min-width: 1200px) 300px");
  expect(gridSizes(2)).toBe("(min-width: 1200px) 600px, (min-width: 640px) 50vw, 100vw");

  const gallery = render(<Gallery columns={3} items={[withSource("/g.jpg")]} />).container;
  expect(gallery.querySelector("img")!.getAttribute("sizes")).toBe(gridSizes(3));

  // HeroSplit switches to two columns at 768; sizes must change there too.
  const hero = render(
    <HeroSplit title="x" subtitle="" image={withSource("/h.jpg")} cta={{ label: "", href: "" }} />,
  ).container;
  expect(hero.querySelector("img")!.getAttribute("sizes")).toContain("(min-width: 768px) 50vw");
});

test("M77: in zig-zag the image is in the wide column on every row", () => {
  const items = [0, 1].map((i) => ({ title: `Ş${i}`, text: "", image: { src: "", alt: "" } }));
  const lines = [...render(<Features items={items} />).container.querySelectorAll("article")];
  expect(lines[0].className).toContain("md:grid-cols-[1fr_1.2fr]");
  expect(lines[1].className).toContain("md:grid-cols-[1.2fr_1fr]");
});

test("M78: the empty image text is hidden when published, visible in the editor", () => {
  const { container } = render(<Media className="w-full" width={4} height={3} lang="tr" />);
  expect(container.querySelector(".kiln-img-empty-text")!.textContent).toBe("Görsel eklenmedi");
  const published = readFileSync("template/app/globals.css.tpl", "utf8");
  expect(published).toMatch(/\.kiln-img-empty-text\s*\{\s*display:\s*none;/);
  expect(readFileSync("app/globals.css", "utf8")).not.toContain("kiln-img-empty-text");
});

test("M83: the post header has a section id; the default back link does not point at a missing page", () => {
  const post = { slug: "a", href: "/a", title: "Başlık", date: "2026-01-02" };
  const { container } = render(<PostHeader anchorId="ust" post={post} />);
  expect(container.querySelector("section")!.id).toBe("ust");
  expect(postHeaderConfig.defaultProps!.backLink).toEqual({ label: "", href: "" });
  expect(Object.keys(postHeaderConfig.fields!)).toContain("anchorId");
});

test("M84: the default content belongs to its own block and the menu goes to existing sections", () => {
  const featuresKey = JSON.stringify(featuresConfig.defaultProps) + JSON.stringify(featuresConfig.fields);
  expect(featuresKey.toLowerCase()).not.toContain("step");

  const ids = new Set(
    [aboutConfig, servicesConfig, contactConfig, featuresConfig].map((c) => `#${c.defaultProps!.anchorId}`),
  );
  for (const l of headerCenteredConfig.defaultProps!.links) expect(ids.has(l.href)).toBe(true);
  expect(headerCenteredConfig.defaultProps!.links.find((l) => l.label === "About")!.href).toBe("#about");
});

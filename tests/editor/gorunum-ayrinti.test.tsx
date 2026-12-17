import { readFileSync } from "node:fs";
import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { PostHeader } from "@/blocks/Blog/PostHeader";
import { Features } from "@/blocks/Features/Features";
import { Gallery } from "@/blocks/Gallery/Gallery";
import { HeroSplit } from "@/blocks/Hero/HeroSplit";
import { Media, izgaraSizes } from "@/lib/Media";
import { aboutConfig } from "@/puck/about.config";
import { postHeaderConfig } from "@/puck/blog.config";
import { contactConfig } from "@/puck/contact.config";
import { featuresConfig } from "@/puck/features.config";
import { headerCenteredConfig } from "@/puck/header-centered.config";
import { servicesConfig } from "@/puck/services.config";

/**
 * Adım 27b: görsel boyutları, zig-zag yerleşimi, boş görsel kutusu,
 * yazı başlığı bloğu ve varsayılan içerik.
 */

const kaynakli = (src: string) => ({
  src,
  alt: "",
  sources: [
    { src: `${src}-480`, w: 480 },
    { src: `${src}-960`, w: 960 },
    { src: `${src}-1600`, w: 1600 },
  ],
});

test("M76: ızgara görselleri telefonda tam genişlik istiyor", () => {
  expect(izgaraSizes(3).endsWith(", 100vw")).toBe(true);
  expect(izgaraSizes(3)).toContain("(min-width: 1200px) 400px");
  expect(izgaraSizes(4)).toContain("(min-width: 1200px) 300px");
  expect(izgaraSizes(2)).toBe("(min-width: 1200px) 600px, (min-width: 640px) 50vw, 100vw");

  const galeri = render(<Gallery columns={3} items={[kaynakli("/g.jpg")]} />).container;
  expect(galeri.querySelector("img")!.getAttribute("sizes")).toBe(izgaraSizes(3));

  // HeroSplit iki sütuna 768'de geçiyor; sizes de orada değişmeli.
  const hero = render(
    <HeroSplit title="x" subtitle="" image={kaynakli("/h.jpg")} cta={{ label: "", href: "" }} />,
  ).container;
  expect(hero.querySelector("img")!.getAttribute("sizes")).toContain("(min-width: 768px) 50vw");
});

test("M77: zig-zag'de görsel her satırda geniş sütunda", () => {
  const items = [0, 1].map((i) => ({ title: `Ş${i}`, text: "", image: { src: "", alt: "" } }));
  const satirlar = [...render(<Features items={items} />).container.querySelectorAll("article")];
  expect(satirlar[0].className).toContain("md:grid-cols-[1fr_1.2fr]");
  expect(satirlar[1].className).toContain("md:grid-cols-[1.2fr_1fr]");
});

test("M78: boş görsel yazısı yayında gizli, editörde görünür", () => {
  const { container } = render(<Media className="w-full" width={4} height={3} lang="tr" />);
  expect(container.querySelector(".kiln-img-empty-metin")!.textContent).toBe("Görsel eklenmedi");
  const yayin = readFileSync("template/app/globals.css.tpl", "utf8");
  expect(yayin).toMatch(/\.kiln-img-empty-metin\s*\{\s*display:\s*none;/);
  expect(readFileSync("app/globals.css", "utf8")).not.toContain("kiln-img-empty-metin");
});

test("M83: yazı başlığının bölüm kimliği var; varsayılan geri bağlantı olmayan sayfayı göstermiyor", () => {
  const post = { slug: "a", href: "/a", title: "Başlık", date: "2026-01-02" };
  const { container } = render(<PostHeader anchorId="ust" post={post} />);
  expect(container.querySelector("section")!.id).toBe("ust");
  expect(postHeaderConfig.defaultProps!.backLink).toEqual({ label: "", href: "" });
  expect(Object.keys(postHeaderConfig.fields!)).toContain("anchorId");
});

test("M84: varsayılan içerik kendi bloğuna ait ve menü var olan bölümlere gidiyor", () => {
  const ozellik = JSON.stringify(featuresConfig.defaultProps) + JSON.stringify(featuresConfig.fields);
  expect(ozellik.toLowerCase()).not.toContain("step");

  const kimlikler = new Set(
    [aboutConfig, servicesConfig, contactConfig, featuresConfig].map((c) => `#${c.defaultProps!.anchorId}`),
  );
  for (const l of headerCenteredConfig.defaultProps!.links) expect(kimlikler.has(l.href)).toBe(true);
  expect(headerCenteredConfig.defaultProps!.links.find((l) => l.label === "About")!.href).toBe("#about");
});

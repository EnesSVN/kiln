import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { Comparison } from "@/blocks/Comparison/Comparison";
import { FAQ } from "@/blocks/FAQ/FAQ";
import { Features } from "@/blocks/Features/Features";
import { Footer } from "@/blocks/Footer/Footer";
import { HeaderMinimal } from "@/blocks/Header/HeaderMinimal";
import { Pricing } from "@/blocks/Pricing/Pricing";
import { SplitText } from "@/lib/SplitText";
import type { Animation } from "@/lib/types";

/**
 * Step 27a: screen readers and text layout. Nameless links, empty columns,
 * headings split letter by letter, skipped heading levels, line breaks.
 */

const emptyImage = { src: "", alt: "" };

test("M54: a link with an empty label or address is not rendered at all", () => {
  const links = [
    { label: "Hakkımızda", href: "/hakkinda" },
    { label: "", href: "/gizli" },
    { label: "   ", href: "/bosluk" },
    { label: "Adressiz", href: "" },
  ];
  const { container } = render(<HeaderMinimal logo="Kiln" links={links} />);
  const paths = [...container.querySelectorAll("nav a")].map((a) => a.getAttribute("href"));
  expect(paths).not.toContain("/gizli");
  expect(paths).not.toContain("/bosluk");
  for (const a of container.querySelectorAll("nav a")) expect(a.textContent?.trim()).not.toBe("");

  const footer = render(
    <Footer about={{ title: "", text: "" }} links={{ title: "", items: links }} contact={{ title: "" }} />,
  ).container;
  expect([...footer.querySelectorAll("a")].map((a) => a.textContent)).toEqual(["Hakkımızda"]);
});

test("M54: a completely empty column in the footer is not rendered", () => {
  const { container } = render(
    <Footer
      about={{ title: "", text: "" }}
      links={{ title: "", items: [{ label: "", href: "/x" }] }}
      contact={{ title: "", phone: "0212 000 00 00" }}
    />,
  );
  const grid = container.querySelector(".grid")!;
  expect(grid.children).toHaveLength(1);
  expect(grid.textContent).toContain("0212 000 00 00");
});

const charAnim: Animation = {
  type: "fade",
  duration: 400,
  delay: 0,
  trigger: "load",
  once: true,
  splitBy: "char",
  stagger: 20,
};

test("M57: splitting into letters does not split emoji sequences or combining accents", () => {
  const family = "👨‍👩‍👧";
  const accent = "e\u0301";
  const { container } = render(
    <h1>
      <SplitText text={`${family} Kaf${accent} açık`} anim={charAnim} />
    </h1>,
  );
  const parts = [...container.querySelectorAll("[data-split]")].map((s) => s.textContent);
  expect(parts).toContain(family);
  expect(parts).toContain(accent);
  // The text stays whole, as it was.
  expect(container.querySelector("h1")!.textContent).toBe(`${family} Kaf${accent} açık`);
  // The letters of each word sit in a single container that does not break lines.
  const wrappers = [...container.querySelectorAll("h1 > span")];
  expect(wrappers.map((k) => k.textContent)).toEqual([family, `Kaf${accent}`, "açık"]);
  for (const k of wrappers) expect((k as HTMLElement).style.whiteSpace).toBe("nowrap");
});

test("M85: with an empty section heading the card headings are h2, otherwise h3", () => {
  const items = [{ title: "Hızlı", text: "", image: emptyImage }];
  const untitled = render(<Features items={items} />).container;
  expect(untitled.querySelector("h3")).toBeNull();
  expect(untitled.querySelector("h2")!.textContent).toBe("Hızlı");

  const withTitle = render(<Features title="Neden biz" items={items} />).container;
  expect(withTitle.querySelector("h2")!.textContent).toBe("Neden biz");
  expect(withTitle.querySelector("h3")!.textContent).toBe("Hızlı");

  const pricing = render(
    <Pricing plans={[{ name: "Temel", price: "100 ₺", period: "", description: "", features: "", cta: { label: "", href: "" } }]} columns={3} />,
  ).container;
  expect(pricing.querySelector("h2")!.textContent).toBe("Temel");
});

test("M85: the comparison table's corner cell is a named column header", () => {
  const { container } = render(
    <Comparison lang="tr" plans={[{ name: "A" }, { name: "B" }]} rows={[{ label: "Alan", values: "✓\n-" }]} />,
  );
  const first = container.querySelector("thead tr")!.firstElementChild!;
  expect(first.tagName).toBe("TH");
  expect(first.getAttribute("scope")).toBe("col");
  expect(first.textContent).toBe("Özellik");
});

test("M80: a multi-line answer keeps its line breaks", () => {
  const { container } = render(<FAQ items={[{ question: "Saatler?", answer: "Hafta içi 9-18\nCumartesi 10-14" }]} />);
  const answer = [...container.querySelectorAll("*")].find((e) => e.textContent === "Hafta içi 9-18\nCumartesi 10-14" && e.children.length === 0)!;
  expect(answer.className).toContain("whitespace-pre-line");
});

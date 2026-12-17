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
 * Adım 27a: ekran okuyucu ve metin düzeni. Adsız bağlantılar, boş sütunlar,
 * harf harf bölünen başlıklar, atlanan başlık düzeyleri, satır sonları.
 */

const bosGorsel = { src: "", alt: "" };

test("M54: etiketi ya da adresi boş bağlantı hiç basılmıyor", () => {
  const links = [
    { label: "Hakkımızda", href: "/hakkinda" },
    { label: "", href: "/gizli" },
    { label: "   ", href: "/bosluk" },
    { label: "Adressiz", href: "" },
  ];
  const { container } = render(<HeaderMinimal logo="Kiln" links={links} />);
  const adresler = [...container.querySelectorAll("nav a")].map((a) => a.getAttribute("href"));
  expect(adresler).not.toContain("/gizli");
  expect(adresler).not.toContain("/bosluk");
  for (const a of container.querySelectorAll("nav a")) expect(a.textContent?.trim()).not.toBe("");

  const ayak = render(
    <Footer about={{ title: "", text: "" }} links={{ title: "", items: links }} contact={{ title: "" }} />,
  ).container;
  expect([...ayak.querySelectorAll("a")].map((a) => a.textContent)).toEqual(["Hakkımızda"]);
});

test("M54: ayaktaki tamamen boş sütun basılmıyor", () => {
  const { container } = render(
    <Footer
      about={{ title: "", text: "" }}
      links={{ title: "", items: [{ label: "", href: "/x" }] }}
      contact={{ title: "", phone: "0212 000 00 00" }}
    />,
  );
  const izgara = container.querySelector(".grid")!;
  expect(izgara.children).toHaveLength(1);
  expect(izgara.textContent).toContain("0212 000 00 00");
});

const harfAnim: Animation = {
  type: "fade",
  duration: 400,
  delay: 0,
  trigger: "load",
  once: true,
  splitBy: "char",
  stagger: 20,
};

test("M57: harflere bölme emoji dizisini ve birleşik aksanı bölmüyor", () => {
  const aile = "👨‍👩‍👧";
  const aksan = "e\u0301";
  const { container } = render(
    <h1>
      <SplitText text={`${aile} Kaf${aksan} açık`} anim={harfAnim} />
    </h1>,
  );
  const parcalar = [...container.querySelectorAll("[data-split]")].map((s) => s.textContent);
  expect(parcalar).toContain(aile);
  expect(parcalar).toContain(aksan);
  // Metin bütün olarak aynen duruyor.
  expect(container.querySelector("h1")!.textContent).toBe(`${aile} Kaf${aksan} açık`);
  // Her kelimenin harfleri satır kırılmayan tek bir kapta.
  const kaplar = [...container.querySelectorAll("h1 > span")];
  expect(kaplar.map((k) => k.textContent)).toEqual([aile, `Kaf${aksan}`, "açık"]);
  for (const k of kaplar) expect((k as HTMLElement).style.whiteSpace).toBe("nowrap");
});

test("M85: bölüm başlığı boşken kart başlıkları h2, doluyken h3", () => {
  const items = [{ title: "Hızlı", text: "", image: bosGorsel }];
  const basliksiz = render(<Features items={items} />).container;
  expect(basliksiz.querySelector("h3")).toBeNull();
  expect(basliksiz.querySelector("h2")!.textContent).toBe("Hızlı");

  const baslikli = render(<Features title="Neden biz" items={items} />).container;
  expect(baslikli.querySelector("h2")!.textContent).toBe("Neden biz");
  expect(baslikli.querySelector("h3")!.textContent).toBe("Hızlı");

  const fiyat = render(
    <Pricing plans={[{ name: "Temel", price: "100 ₺", period: "", description: "", features: "", cta: { label: "", href: "" } }]} columns={3} />,
  ).container;
  expect(fiyat.querySelector("h2")!.textContent).toBe("Temel");
});

test("M85: karşılaştırma tablosunun köşe hücresi adlı bir sütun başlığı", () => {
  const { container } = render(
    <Comparison lang="tr" plans={[{ name: "A" }, { name: "B" }]} rows={[{ label: "Alan", values: "✓\n-" }]} />,
  );
  const ilk = container.querySelector("thead tr")!.firstElementChild!;
  expect(ilk.tagName).toBe("TH");
  expect(ilk.getAttribute("scope")).toBe("col");
  expect(ilk.textContent).toBe("Özellik");
});

test("M80: çok satırlı cevap satır sonlarını koruyor", () => {
  const { container } = render(<FAQ items={[{ question: "Saatler?", answer: "Hafta içi 9-18\nCumartesi 10-14" }]} />);
  const cevap = [...container.querySelectorAll("*")].find((e) => e.textContent === "Hafta içi 9-18\nCumartesi 10-14" && e.children.length === 0)!;
  expect(cevap.className).toContain("whitespace-pre-line");
});

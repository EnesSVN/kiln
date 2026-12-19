import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { gorunumNitelikleri } from "@/lib/gorunum";
import { Render } from "@/lib/render";
import { tokenCss } from "@/lib/tokens-core.mjs";
import type { SiteNode } from "@/lib/types";

// Blokların "Görünüm" grubu: zemin, hiza, köşe, yazı boyu, genişlik.

const dugum = (props: Record<string, unknown>): SiteNode =>
  ({ id: "c1", type: "CTA", props: { title: "Merhaba", cta: { label: "", href: "" }, ...props } }) as SiteNode;

test("ayar yoksa blok sarılmıyor: eski sayfalar birebir aynı", () => {
  expect(gorunumNitelikleri(undefined)).toBeNull();
  expect(gorunumNitelikleri({})).toBeNull();
  // Yazı boyu %100 = tema; tek başına bir şey değiştirmiyor.
  expect(gorunumNitelikleri({ yazi: 100 })).toBeNull();
  const eski = renderToStaticMarkup(<Render nodes={[dugum({})]} />);
  expect(eski).not.toContain("data-gorunum");
});

test("hazır zemin nitelikle, özel renk satır içi değişkenle yazılıyor", () => {
  expect(gorunumNitelikleri({ zemin: "ters" })?.["data-zemin"]).toBe("ters");
  const ozel = gorunumNitelikleri({ zemin: "#1f2937" });
  expect(ozel?.["data-zemin"]).toBeUndefined();
  expect(ozel?.style["--c-bg"]).toBe("#1f2937");
  // Koyu zeminde metin temanın açık ucu.
  expect(ozel?.style["--c-fg"]).toBe("var(--t-acik)");
});

test("satır içi stile giden değerler süzülüyor", () => {
  // Renk deseni dışı değer stile hiç girmiyor (CSS'e bildirim eklenemesin).
  expect(gorunumNitelikleri({ zemin: "red;background:url(x)" })).toBeNull();
  // Sayılar aralığa çekiliyor, sayı olmayan atılıyor.
  expect(gorunumNitelikleri({ kose: 500 })?.style["--radius"]).toBe("64px");
  expect(gorunumNitelikleri({ kose: "8" as unknown as number })).toBeNull();
  expect(gorunumNitelikleri({ yazi: 10 })?.style["--yazi"]).toBe("0.5");
  expect(gorunumNitelikleri({ genislik: 0 })?.style["--genislik"]).toBe("100%");
  expect(gorunumNitelikleri({ genislik: 100 })?.style["--genislik"]).toBe("320px");
  expect(gorunumNitelikleri({ hiza: "yana" as "orta" })).toBeNull();
});

test("renderer ayarlı bloğu kutu oluşturmayan bir sarıcıya alıyor", () => {
  const kap = document.createElement("div");
  kap.innerHTML = renderToStaticMarkup(
    <Render nodes={[dugum({ gorunum: { zemin: "vurgu", hiza: "orta", kose: 0, yazi: 120 } })]} />,
  );
  const sarici = kap.querySelector("[data-gorunum]") as HTMLElement;
  expect(sarici).not.toBeNull();
  expect(sarici.style.display).toBe("contents");
  expect(sarici.dataset.zemin).toBe("vurgu");
  expect(sarici.dataset.hiza).toBe("orta");
  expect(sarici.hasAttribute("data-yazi")).toBe(true);
  expect(sarici.style.getPropertyValue("--radius")).toBe("0px");
  expect(sarici.style.getPropertyValue("--yazi")).toBe("1.2");
  // Blok sarıcının içinde, kendisi değişmeden.
  expect(sarici.querySelector("section")).not.toBeNull();
});

test("tema CSS'i hazır seçeneklerin kurallarını ve açık/koyu uçları taşıyor", () => {
  const css = tokenCss({
    colors: { bg: "#ffffff", fg: "#111111", muted: "#666666", primary: "#2255ff", primaryFg: "#ffffff", border: "#eeeeee" },
    font: { heading: "inter", body: "inter" },
    scale: { h1: 56, h2: 40, h3: 24, body: 17 },
    radius: 8,
    spacing: "normal",
  } as Parameters<typeof tokenCss>[0]);
  expect(css).toContain("--t-acik: #ffffff;");
  expect(css).toContain("--t-koyu: #111111;");
  expect(css).toMatch(/\[data-zemin="ters"\] \{\n {2}--c-bg: #111111;/);
  expect(css).toMatch(/\[data-zemin="vurgu"\][^}]*--c-primary: #ffffff;/);
  expect(css).toMatch(/\[data-yazi\][^}]*--fs-h1: calc\(clamp\([^)]*\) \* var\(--yazi, 1\)\)/);
  expect(css).toContain('[data-hiza="orta"] { text-align: center; }');
});

test("editörde: bloğun zemini Ters, köşesi Özel 20 px yapılıyor ve kaydediliyor", async () => {
  const { act, blokEkle, editoruAc, fireEvent, kayitliSite, screen, tuvalde } = await import("./yardimci");
  await editoruAc();
  blokEkle("CTA");
  fireEvent.click(await tuvalde("CTA"));
  fireEvent.click(await screen.findByRole("button", { name: "Background: Inverted" }));
  fireEvent.click(screen.getByRole("button", { name: "Corners: Custom" }));
  const sayi = (await screen.findAllByRole("spinbutton")).find((e) => (e as HTMLInputElement).max === "64")!;
  await act(async () => {
    fireEvent.change(sayi, { target: { value: "20" } });
  });
  const site = await kayitliSite();
  const cta = site.pages[0].nodes.find((n) => n.type === "CTA")!;
  expect(cta.props.gorunum).toEqual({ zemin: "ters", kose: 20 });
  // Tuvalde de sarıcı var.
  const iframe = document.querySelector("iframe");
  const belge = iframe?.contentDocument ?? document;
  expect(belge.querySelector('[data-zemin="ters"]')).not.toBeNull();
});

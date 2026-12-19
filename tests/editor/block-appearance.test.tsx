import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { appearanceAttributes } from "@/lib/appearance";
import { Render } from "@/lib/render";
import { tokenCss } from "@/lib/tokens-core.mjs";
import type { SiteNode } from "@/lib/types";

// The blocks' "Appearance" group: background, alignment, corners, text size, width.

const node = (props: Record<string, unknown>): SiteNode =>
  ({ id: "c1", type: "CTA", props: { title: "Merhaba", cta: { label: "", href: "" }, ...props } }) as SiteNode;

test("ayar yoksa blok sarılmıyor: eski sayfalar birebir aynı", () => {
  expect(appearanceAttributes(undefined)).toBeNull();
  expect(appearanceAttributes({})).toBeNull();
  // Text size 100% = theme; on its own it changes nothing.
  expect(appearanceAttributes({ textScale: 100 })).toBeNull();
  const old = renderToStaticMarkup(<Render nodes={[node({})]} />);
  expect(old).not.toContain("data-appearance");
});

test("hazır zemin nitelikle, özel renk satır içi değişkenle yazılıyor", () => {
  expect(appearanceAttributes({ background: "inverted" })?.["data-bg"]).toBe("inverted");
  const custom = appearanceAttributes({ background: "#1f2937" });
  expect(custom?.["data-bg"]).toBeUndefined();
  expect(custom?.style["--c-bg"]).toBe("#1f2937");
  // On a dark background the text is the theme's light end.
  expect(custom?.style["--c-fg"]).toBe("var(--t-light)");
});

test("satır içi stile giden değerler süzülüyor", () => {
  // A value outside the colour pattern never gets into the style (no declarations can be injected into the CSS).
  expect(appearanceAttributes({ background: "red;background:url(x)" })).toBeNull();
  // Numbers are clamped to the range, non-numbers are dropped.
  expect(appearanceAttributes({ radius: 500 })?.style["--radius"]).toBe("64px");
  expect(appearanceAttributes({ radius: "8" as unknown as number })).toBeNull();
  expect(appearanceAttributes({ textScale: 10 })?.style["--text-scale"]).toBe("0.5");
  expect(appearanceAttributes({ width: 0 })?.style["--content-width"]).toBe("100%");
  expect(appearanceAttributes({ width: 100 })?.style["--content-width"]).toBe("320px");
  expect(appearanceAttributes({ align: "yana" as "center" })).toBeNull();
});

test("renderer ayarlı bloğu kutu oluşturmayan bir sarıcıya alıyor", () => {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(
    <Render nodes={[node({ appearance: { background: "accent", align: "center", radius: 0, textScale: 120 } })]} />,
  );
  const wrapper = container.querySelector("[data-appearance]") as HTMLElement;
  expect(wrapper).not.toBeNull();
  expect(wrapper.style.display).toBe("contents");
  expect(wrapper.dataset.bg).toBe("accent");
  expect(wrapper.dataset.align).toBe("center");
  expect(wrapper.hasAttribute("data-text-scale")).toBe(true);
  expect(wrapper.style.getPropertyValue("--radius")).toBe("0px");
  expect(wrapper.style.getPropertyValue("--text-scale")).toBe("1.2");
  // The block is inside the wrapper, unchanged.
  expect(wrapper.querySelector("section")).not.toBeNull();
});

test("tema CSS'i hazır seçeneklerin kurallarını ve açık/koyu uçları taşıyor", () => {
  const css = tokenCss({
    colors: { bg: "#ffffff", fg: "#111111", muted: "#666666", primary: "#2255ff", primaryFg: "#ffffff", border: "#eeeeee" },
    font: { heading: "inter", body: "inter" },
    scale: { h1: 56, h2: 40, h3: 24, body: 17 },
    radius: 8,
    spacing: "normal",
  } as Parameters<typeof tokenCss>[0]);
  expect(css).toContain("--t-light: #ffffff;");
  expect(css).toContain("--t-dark: #111111;");
  expect(css).toMatch(/\[data-bg="inverted"\] \{\n {2}--c-bg: #111111;/);
  expect(css).toMatch(/\[data-bg="accent"\][^}]*--c-primary: #ffffff;/);
  expect(css).toMatch(/\[data-text-scale\][^}]*--fs-h1: calc\(clamp\([^)]*\) \* var\(--text-scale, 1\)\)/);
  expect(css).toContain('[data-align="center"] { text-align: center; }');
});

test("editörde: bloğun zemini Ters, köşesi Özel 20 px yapılıyor ve kaydediliyor", async () => {
  const { act, addBlock, openEditor, fireEvent, savedSite, screen, onCanvas } = await import("./helpers");
  await openEditor();
  addBlock("CTA");
  fireEvent.click(await onCanvas("CTA"));
  fireEvent.click(await screen.findByRole("button", { name: "Background: Inverted" }));
  fireEvent.click(screen.getByRole("button", { name: "Corners: Custom" }));
  const num = (await screen.findAllByRole("spinbutton")).find((e) => (e as HTMLInputElement).max === "64")!;
  await act(async () => {
    fireEvent.change(num, { target: { value: "20" } });
  });
  const site = await savedSite();
  const cta = site.pages[0].nodes.find((n) => n.type === "CTA")!;
  expect(cta.props.appearance).toEqual({ background: "inverted", radius: 20 });
  // The canvas has the wrapper too.
  const iframe = document.querySelector("iframe");
  const doc = iframe?.contentDocument ?? document;
  expect(doc.querySelector('[data-bg="inverted"]')).not.toBeNull();
});

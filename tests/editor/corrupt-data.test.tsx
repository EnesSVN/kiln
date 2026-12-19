import { render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import CurrentPreview from "@/app/preview/current/page";
import { DEMOS } from "@/app/edit/edit-utils";
import { blocks } from "@/blocks";
import { BlockBoundary } from "@/lib/block-boundary";
import { repairBlocks, propsOnar } from "@/lib/block-repair";
import { parseSite } from "@/lib/schema";
import { saveSite } from "@/lib/storage";
import type { Site } from "@/lib/types";
import { createPuckConfig } from "@/puck/config";
import { openEditor, fireEvent, savedSite, screen, onCanvas, waitFor } from "./helpers";

afterEach(() => vi.restoreAllMocks());

// M4 · M109: broken or incomplete block data must not take down the editor or the preview.

const config = createPuckConfig("en", "en");
const fallback = (type: string) =>
  config.components[type]?.defaultProps as Record<string, unknown> | undefined;

test("M4: demolarda onarım görünen sayfayı değiştirmiyor ve ikinci kez hiçbir şey yapmıyor", () => {
  for (const [name, raw] of Object.entries(DEMOS)) {
    const site = parseSite(raw);
    const repairedSite = repairBlocks(site, fallback);
    expect(repairBlocks(repairedSite, fallback), `${name} kararlı`).toBe(repairedSite);
    site.pages.forEach((p, i) =>
      p.nodes.forEach((n, j) => {
        const Block = blocks[n.type];
        const renderBlock = (props: Record<string, unknown>) =>
          renderToStaticMarkup(<Block id={n.id} {...props} lang={site.meta.lang} />);
        expect(renderBlock(repairedSite.pages[i].nodes[j].props), `${name} ${n.type}`).toBe(renderBlock(n.props));
      }),
    );
  }
});

test("M4: her blok, bütün alanları bozuk veriyle onarıldıktan sonra çiziliyor ve onarım kararlı", () => {
  const types = Object.keys(blocks);
  expect(types.length).toBeGreaterThan(20);
  for (const type of types) {
    const v = fallback(type);
    expect(v, type).toBeTruthy();
    // Every field has the wrong type: an object instead of text, text instead of an array, a number instead of an object...
    const corrupt: Record<string, unknown> = {};
    for (const [k, d] of Object.entries(v!)) {
      corrupt[k] = Array.isArray(d) ? "metin" : typeof d === "object" ? 7 : typeof d === "string" ? {} : "x";
    }
    for (const props of [corrupt, {}, { items: [null, "a", { partial: true }] }]) {
      const repairedSite = propsOnar(props, v);
      expect(propsOnar(repairedSite, v), `${type} kararlı`).toBe(repairedSite);
      const Block = blocks[type];
      expect(() => renderToStaticMarkup(<Block id="x" {...repairedSite} lang="en" />), type).not.toThrow();
    }
  }
});

test("M4: sayı beklenen metin alanı metne çevriliyor, duyarlı değer ve fazladan anahtar korunuyor", () => {
  const v = { title: "", columns: 3, extra: undefined };
  const p = propsOnar({ title: 2026, columns: { base: 1, md: 2 }, mine: "kalsın" }, v);
  expect(p).toEqual({ title: "2026", columns: { base: 1, md: 2 }, mine: "kalsın" });
});

function corruptSite(): Site {
  return {
    ...parseSite(DEMOS.kepenk),
    id: "bozuk-site",
    pages: [
      {
        slug: "",
        title: "Home",
        nodes: [
          { id: "FAQ-1", type: "FAQ", props: { title: "SSS", items: "metin" } },
          { id: "CTA-1", type: "CTA", props: { title: "Bize yazın" } },
        ],
      },
    ],
  } as Site;
}

test("M4: items alanı metin olan SSS bloğu editörü kilitlemiyor; onarılıp kaydediliyor", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  saveSite(corruptSite());
  await openEditor();
  await onCanvas("FAQ");
  await onCanvas("CTA");
  const site = await savedSite();
  const faq = site.pages[0].nodes.find((n) => n.type === "FAQ")!;
  expect(Array.isArray(faq.props.items)).toBe(true);
  // The title the user typed is kept; the broken list is replaced with an empty one, not sample questions.
  expect(faq.props.title).toBe("SSS");
  expect(faq.props.items).toEqual([]);
});

test("M109: önizlemede patlayan blok yalnızca kendi yerinde hata gösteriyor", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  // The preview does no repair (the editor may never have been opened): the boundary is required.
  saveSite(corruptSite());
  render(<CurrentPreview />);
  const warnings = await screen.findByRole("alert");
  expect(warnings.textContent).toContain("FAQ");
  await waitFor(() => expect(document.body.textContent).toContain("Bize yazın"));
});

test("BlokSinir: içindeki bileşen hata atınca iletisi görünüyor", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const Thrower = () => {
    throw new Error("bozuldu");
  };
  render(
    <BlockBoundary name="Deneme" lang="tr">
      <Thrower />
    </BlockBoundary>,
  );
  expect(screen.getByRole("alert").textContent).toContain("bozuldu");
});

test("M110: önceki açılış kendi bloğunu çizerken bitmediyse bloklar bekletiliyor, istenince çiziliyor", async () => {
  const site = {
    ...corruptSite(),
    custom: [
      {
        name: "Selam",
        source: `import { Reveal } from "@/lib/Reveal";
export const fields = { title: { type: "text" } };
export const defaultProps = { title: "Merhaba" };
export default function Selam({ title }: { title: string }) {
  return <section><Reveal>{title}</Reveal></section>;
}
`,
      },
    ],
    pages: [{ slug: "", title: "Home", nodes: [{ id: "selam-1", type: "Selam", props: { title: "Merhaba dünya" } }] }],
  } as Site;
  saveSite(site);
  // The previous open froze while setting up the canvas: the marker was left undeleted.
  localStorage.setItem(`kiln:ozel-cizim:${site.id}`, "1");

  await openEditor();
  await waitFor(() => expect(screen.getByText("Your blocks were paused")).toBeTruthy(), { timeout: 15000 });
  await waitFor(() =>
    expect(document.querySelector("[data-puck-component='selam-1']")?.textContent).toContain("Selam is paused"),
  );
  // No content was lost.
  expect((await savedSite()).pages[0].nodes.some((n) => n.id === "selam-1")).toBe(true);

  // "Draw them anyway": the block is drawn and the marker is written again for this open.
  fireEvent.click(screen.getByRole("button", { name: "Draw them anyway" }));
  await waitFor(() =>
    expect(document.querySelector("[data-puck-component='selam-1']")?.textContent).toContain("Merhaba dünya"),
  );
  expect(screen.queryByText("Your blocks were paused")).toBeNull();
  expect(localStorage.getItem(`kiln:ozel-cizim:${site.id}`)).not.toBeNull();
});

test("M110: olağan açılışta işaret tuval ayakta kalınca siliniyor", async () => {
  const site = {
    ...corruptSite(),
    id: "olagan-site",
    custom: [
      {
        name: "Selam",
        source: `import { Reveal } from "@/lib/Reveal";
export const fields = { title: { type: "text" } };
export default function Selam({ title }: { title: string }) {
  return <section><Reveal>{title}</Reveal></section>;
}
`,
      },
    ],
    pages: [{ slug: "", title: "Home", nodes: [{ id: "selam-1", type: "Selam", props: { title: "Merhaba dünya" } }] }],
  } as Site;
  saveSite(site);
  const editor = await openEditor();
  await waitFor(
    () => expect(document.querySelector("[data-puck-component='selam-1']")?.textContent).toContain("Merhaba dünya"),
    { timeout: 15000 },
  );
  expect(screen.queryByText("Your blocks were paused")).toBeNull();
  // Leaving the editor is not a freeze: no marker is left.
  editor.unmount();
  expect(localStorage.getItem(`kiln:ozel-cizim:${site.id}`)).toBeNull();
});

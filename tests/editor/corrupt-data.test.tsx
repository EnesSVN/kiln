import { render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import CurrentPreview from "@/app/preview/current/page";
import { DEMOS } from "@/app/edit/edit-utils";
import { blocks } from "@/blocks";
import { BlockBoundary } from "@/lib/block-boundary";
import { repairBlocks, repairProps } from "@/lib/block-repair";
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

test("M4: on the demos the repair does not change the visible page and does nothing the second time", () => {
  for (const [name, raw] of Object.entries(DEMOS)) {
    const site = parseSite(raw);
    const repairedSite = repairBlocks(site, fallback);
    expect(repairBlocks(repairedSite, fallback), `${name} is stable`).toBe(repairedSite);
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

test("M4: every block is drawn after all its fields are repaired from broken data, and the repair is stable", () => {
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
      const repairedSite = repairProps(props, v);
      expect(repairProps(repairedSite, v), `${type} is stable`).toBe(repairedSite);
      const Block = blocks[type];
      expect(() => renderToStaticMarkup(<Block id="x" {...repairedSite} lang="en" />), type).not.toThrow();
    }
  }
});

test("M4: a text field given a number is turned into text; a responsive value and extra keys are kept", () => {
  const v = { title: "", columns: 3, extra: undefined };
  const p = repairProps({ title: 2026, columns: { base: 1, md: 2 }, mine: "kalsın" }, v);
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

test("M4: an FAQ block whose items field is text does not lock the editor; it is repaired and saved", async () => {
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

test("M109: a block blowing up in the preview shows an error only in its own place", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  // The preview does no repair (the editor may never have been opened): the boundary is required.
  saveSite(corruptSite());
  render(<CurrentPreview />);
  const warnings = await screen.findByRole("alert");
  expect(warnings.textContent).toContain("FAQ");
  await waitFor(() => expect(document.body.textContent).toContain("Bize yazın"));
});

test("BlockBoundary: when the component inside throws, its message shows", () => {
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

test("M110: if the previous open did not finish drawing a custom block, the blocks are held back and drawn on request", async () => {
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

test("M110: on a normal open the marker is removed once the canvas stays up", async () => {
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

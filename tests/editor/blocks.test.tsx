import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { blocks } from "@/blocks";
import { act, addBlock, openEditor, fireEvent, savedSite, screen, waitFor, within } from "./helpers";

let errors: string[] = [];
beforeEach(() => {
  errors = [];
  // React's and the browser's "error" channel: everything that comes out while drawing on the canvas.
  vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => {
    const m = a.map(String).join(" ");
    // jsdom computes no layout; the position of Puck's selection frame comes
    // out NaN. Not something that happens in a browser, so it is not counted.
    // Only that one property (top) is suppressed; another NaN style error
    // could be a real bug and should show in the test.
    if (a[0] === "`NaN` is an invalid value for the `%s` css style property." && a[1] === "top") return;
    errors.push(m);
  });
});
afterEach(() => vi.restoreAllMocks());

const select = async (type: string) => {
  const el = await waitFor(() => {
    const e = document.querySelector(`[data-puck-component^='${type}-']`) as HTMLElement | null;
    if (!e) throw new Error(`${type} is not on the canvas`);
    return e;
  });
  await act(async () => {
    fireEvent.click(el);
  });
  return el;
};

test("every block in the drawer is added, drawn on the canvas without errors and saved", async () => {
  await openEditor();
  const types = Object.keys(blocks);
  for (const t of types) addBlock(t);
  const site = await savedSite();
  expect(site.pages[0].nodes.map((n) => n.type)).toEqual(types);
  for (const t of types) {
    const el = document.querySelector(`[data-puck-component^='${t}-']`);
    expect(el, t).toBeTruthy();
    expect(el?.textContent?.length ?? 0, `${t} was drawn empty`).toBeGreaterThan(0);
  }
  expect(errors).toEqual([]);
});

test("the selected block's fields are edited in the right panel", async () => {
  await openEditor();
  addBlock("FAQ");
  addBlock("Contact");
  await select("FAQ");
  const field = screen.getAllByLabelText("Section title")[0] as HTMLInputElement;
  expect(field.value).toBe("Frequently asked");
  fireEvent.change(field, { target: { value: "Sık sorulanlar" } });
  let site = await savedSite();
  expect(site.pages[0].nodes[0].props.title).toBe("Sık sorulanlar");
  expect(document.querySelector("[data-puck-component^='FAQ-']")?.textContent).toContain("Sık sorulanlar");

  // When another block is selected the panel shows its fields.
  await select("Contact");
  expect(screen.getAllByLabelText(/^Form submit URL/).length).toBeGreaterThan(0);
  const form = screen.getAllByLabelText(/^Form submit URL/)[0] as HTMLInputElement;
  fireEvent.change(form, { target: { value: "https://formsubmit.co/a@b.co" } });
  site = await savedSite();
  expect(site.pages[0].nodes[1].props.formAction).toBe("https://formsubmit.co/a@b.co");
  expect(errors).toEqual([]);
});

test("clicking a heading on the canvas and typing changes the text", async () => {
  await openEditor();
  addBlock("FAQ");
  await savedSite();
  const editable = within(document.querySelector("[data-puck-component^='FAQ-']") as HTMLElement)
    .getByText("Frequently asked")
    .closest("[contenteditable]") as HTMLElement;
  expect(editable).toBeTruthy();
  await act(async () => {
    editable.focus();
    editable.textContent = "Merak edilenler";
    fireEvent.input(editable);
    fireEvent.blur(editable);
  });
  const site = await savedSite();
  expect(site.pages[0].nodes[0].props.title).toBe("Merak edilenler");
});

test("when a block is locked its fields become read-only", async () => {
  await openEditor();
  addBlock("CTA");
  await select("CTA");
  const locks = screen.getAllByRole("button", { name: /Lock this block/ })[0];
  fireEvent.click(locks);
  const site = await savedSite();
  expect(site.locked).toContain(site.pages[0].nodes[0].id);
  const field = screen.getAllByLabelText("Title")[0] as HTMLInputElement;
  expect(field.readOnly || field.disabled).toBe(true);
});

test("every block in the editor's config is in the renderer's block map", async () => {
  const { createPuckConfig } = await import("@/puck/config");
  const { blocks: map } = await import("@/blocks");
  const missing = Object.keys(createPuckConfig("en", "en").components).filter((t) => !(t in map));
  expect(missing).toEqual([]);
});

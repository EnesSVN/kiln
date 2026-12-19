import { renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { DEMOS } from "@/app/edit/edit-utils";
import { useCanvasWarnings } from "@/app/edit/hooks/useCanvasWarnings";
import { setLang } from "@/lib/lang-store";
import { SiteSchema, parseSite, setSchemaLang } from "@/lib/schema";
import type { Site } from "@/lib/types";
import { fallbackId } from "@/puck/adapter";
import { createPuckConfig } from "@/puck/config";
import { startFromTheme } from "@/puck/fields/ResponsiveNumberField";
import { isAnimatedGif } from "@/puck/fields/image-io";
import { act, button, openEditor, fireEvent, savedSite, screen, waitFor, within, selectFromMenu } from "./helpers";

afterEach(() => {
  act(() => setLang("en"));
  setSchemaLang("en");
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.querySelectorAll("iframe").forEach((f) => f.remove());
});

function siteWithLinks(hrefs: string[]): Site {
  const site = parseSite(DEMOS.kepenk);
  return {
    ...site,
    pages: [
      {
        ...site.pages[0],
        nodes: hrefs.map((href, i) => ({ id: `b${i}`, type: "CTA", props: { button: { label: `Git ${i}`, href } } })),
      },
    ],
  };
}

test("M34: a dismissed dead-link warning stays hidden and comes back when a new dead link appears", () => {
  const { result, rerender } = renderHook(({ site }) => useCanvasWarnings(site, ""), {
    initialProps: { site: siteWithLinks(["#yok"]) },
  });
  expect(result.current.deadLinks).toHaveLength(1);
  act(() => result.current.dismissDead());
  expect(result.current.deadLinks).toHaveLength(0);
  // The same problem: it stays hidden.
  rerender({ site: siteWithLinks(["#yok"]) });
  expect(result.current.deadLinks).toHaveLength(0);
  // A new dead link: the warning comes back.
  rerender({ site: siteWithLinks(["#yok", "#baska"]) });
  expect(result.current.deadLinks).toHaveLength(2);
});

test("M34: a dismissed h1 warning does not come back on the next count, it comes for a new h1", () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  const iframe = document.createElement("iframe");
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument!;
  const addH1 = () => doc.body.appendChild(doc.createElement("h1"));
  addH1();
  addH1();
  const { result } = renderHook(() => useCanvasWarnings(null, ""));
  act(() => vi.advanceTimersByTime(1300));
  expect(result.current.h1Count).toBe(2);
  act(() => result.current.dismissH1());
  expect(result.current.h1Count).toBe(1);
  act(() => vi.advanceTimersByTime(5000));
  expect(result.current.h1Count).toBe(1);
  addH1();
  act(() => vi.advanceTimersByTime(1300));
  expect(result.current.h1Count).toBe(3);
});

/* ------------------------------------------------------ M73 · texts */

test("M73: validation messages are in the interface language", () => {
  const site = parseSite(DEMOS.kepenk);
  const corrupt = { ...site, pages: [{ ...site.pages[0], post: { date: "17.12.2026" } }] };
  setSchemaLang("en");
  const en = SiteSchema.safeParse(corrupt);
  expect(en.success).toBe(false);
  expect(en.error!.issues.map((i) => i.message)).toContain("date must be YYYY-MM-DD");
  setSchemaLang("tr");
  const tr = SiteSchema.safeParse(corrupt);
  expect(tr.error!.issues.map((i) => i.message)).toContain("tarih YYYY-AA-GG olmalı");
  // Zod's own messages are Turkish too.
  const type = SiteSchema.safeParse({ ...site, meta: { ...site.meta, title: 42 } });
  expect(type.error!.issues[0].message).not.toMatch(/expected/i);
  // In both languages even without a home page.
  const withoutHome = { ...site, pages: [{ ...site.pages[0], slug: "x" }] };
  expect(SiteSchema.safeParse(withoutHome).error!.issues.map((i) => i.message).join()).toMatch(/kez var/);
  setSchemaLang("en");
  expect(SiteSchema.safeParse(withoutHome).error!.issues.map((i) => i.message).join()).toMatch(/appears 0 times/);
});

test("M73: the page language follows the interface language; the empty canvas shows the demos' names", async () => {
  await openEditor();
  expect(document.documentElement.lang).toBe("en");
  // The demo buttons show the site's name, not its id.
  expect(screen.getByRole("button", { name: "Demir Kepenk Sistemleri" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "kepenk" })).toBeNull();
  selectFromMenu("More", "Türkçe");
  await screen.findByRole("button", { name: "Sayfalar" });
  expect(document.documentElement.lang).toBe("tr");
});

test("M73: if a site opened from the menu no longer exists, the right reason is given", async () => {
  await openEditor();
  addBlockAndSave();
  const first = await savedSite();
  fireEvent.click(button("Sites"));
  fireEvent.click(screen.getByRole("menuitem", { name: "+ New site" }));
  await waitFor(async () => expect((await savedSite()).id).not.toBe(first.id));
  fireEvent.click(button("Sites"));
  const item = within(screen.getByRole("menu"))
    .getAllByRole("menuitem")
    .find((m) => m.textContent === first.meta.title)!;
  // Another tab deleted the site.
  const sites = JSON.parse(localStorage.getItem("kiln:sites")!);
  delete sites[first.id];
  localStorage.setItem("kiln:sites", JSON.stringify(sites));
  await act(async () => {
    fireEvent.click(item);
  });
  await screen.findByText("This site is no longer saved in this browser");
  expect(screen.queryByText(/does not match the schema/)).toBeNull();
});

function addBlockAndSave() {
  const item = screen.getByTestId("drawer-item:CTA");
  fireEvent.click(item.querySelector("[class*='DrawerItem-name']") ?? item);
}

test("M81: an array item's empty summary is English in the English interface", () => {
  const en = createPuckConfig("en");
  const tr = createPuckConfig("tr");
  type WithSummary = { getItemSummary: (o: unknown, i?: number) => string };
  const summary = (c: typeof en, block: string, field: string) =>
    (c.components[block].fields as Record<string, WithSummary>)[field].getItemSummary;
  expect(summary(en, "FAQ", "items")({ question: "" }, 0)).toBe("Question");
  expect(summary(en, "Team", "members")({ name: "" }, 0)).toBe("Person");
  expect(summary(tr, "FAQ", "items")({ question: "" }, 0)).toBe("Soru");
  // The text the user typed is not touched.
  expect(summary(en, "FAQ", "items")({ question: "Ne zaman?" }, 0)).toBe("Ne zaman?");
});

/* ---------------------------------------------------- M82 · inner spacing */

test("M82: 'Custom' padding starts with the theme's value, not 0", () => {
  expect(startFromTheme("normal", "section")).toEqual({ base: 32, md: 64, lg: 96 });
  expect(startFromTheme("wide", "section")).toEqual({ base: 48, md: 96, lg: 96 });
  expect(startFromTheme("compact", "band")).toEqual({ base: 8, md: 16 });
  expect(startFromTheme(undefined, "section").base).toBeGreaterThan(0);
});

test("M82: switching to 'Custom' in the editor does not stick the block to the edge", async () => {
  await openEditor();
  addBlockAndSave();
  const cta = await waitFor(() => {
    const e = document.querySelector("[data-puck-component^='CTA-']") as HTMLElement | null;
    if (!e) throw new Error("missing");
    return e;
  });
  fireEvent.click(cta);
  fireEvent.click(await screen.findByRole("button", { name: "Custom" }));
  const site = await savedSite();
  const padding = site.pages[0].nodes.find((n) => n.type === "CTA")!.props.padding;
  expect(padding).not.toBe(0);
  expect(padding).toMatchObject({ base: expect.any(Number) });
  expect((padding as { base: number }).base).toBeGreaterThan(0);
});

/* --------------------------------------------------- M74 · keyboard */

test("M74: Tab indents in the code field, but Esc+Tab and Shift+Tab leave the field", async () => {
  await openEditor();
  fireEvent.click(
    screen.getAllByRole("button", { name: "Your blocks" }).find((b) => !b.closest("[class*='Drawer']") && !b.closest("[class*='Sidebar']"))!,
  );
  const panel = within(screen.getByRole("complementary", { name: "Your blocks" }));
  fireEvent.click(panel.getByRole("button", { name: "+ New block" }));
  const code = panel.getByRole("textbox") as HTMLTextAreaElement;
  expect(code.getAttribute("aria-describedby")).toBeTruthy();
  // Tab: girinti, odak yerinde.
  expect(fireEvent.keyDown(code, { key: "Tab" })).toBe(false);
  // Shift+Tab: left to the browser.
  expect(fireEvent.keyDown(code, { key: "Tab", shiftKey: true })).toBe(true);
  // Esc, then Tab: left to the browser; the next Tab indents again.
  fireEvent.keyDown(code, { key: "Escape" });
  expect(fireEvent.keyDown(code, { key: "Tab" })).toBe(true);
  expect(fireEvent.keyDown(code, { key: "Tab" })).toBe(false);
});

test("M74: the site menu can be used with the keyboard", async () => {
  await openEditor();
  const trigger = button("Sites");
  fireEvent.click(trigger);
  const menu = screen.getByRole("menu");
  const buttons = [...menu.querySelectorAll("button")];
  await waitFor(() => expect(document.activeElement).toBe(buttons[0]));
  fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
  expect(document.activeElement).toBe(buttons[1]);
  fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
  fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
  expect(document.activeElement).toBe(buttons[buttons.length - 1]);
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  expect(screen.queryByRole("menu")).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

test("M74: the theme sliders have names, and a drawer block can be added with the keyboard", async () => {
  await openEditor();
  fireEvent.click(button("Theme"));
  expect(screen.getByRole("slider", { name: "Type size: Heading 1" })).toBeTruthy();
  expect(screen.getByRole("slider", { name: "Corner radius" })).toBeTruthy();
  const item = screen.getByTestId("drawer-item:FAQ").querySelector("[role='button']") as HTMLElement;
  expect(item.tabIndex).toBe(0);
  fireEvent.keyDown(item, { key: "Enter" });
  await waitFor(() => expect(document.querySelector("[data-puck-component^='FAQ-']")).toBeTruthy());
});

test("M74: ⌘S tuvalin iframe'inden de kaydediyor", async () => {
  await openEditor();
  const iframe = document.createElement("iframe");
  document.body.appendChild(iframe);
  await waitFor(() => {
    const event = new (iframe.contentWindow as unknown as typeof globalThis).KeyboardEvent("keydown", { key: "s", metaKey: true, cancelable: true });
    iframe.contentWindow!.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });
});

/* ------------------------------------------------ M86 · small things */

test("M86: an animated GIF is recognised, a single-frame GIF is not", () => {
  const start = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0, 1, 0, 0, 0, 0];
  const frameCount = [0x21, 0xf9, 0x04, 0, 0, 0, 0, 0, 0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x4c, 0x01, 0];
  expect(isAnimatedGif(new Uint8Array([...start, ...frameCount, 0x3b]))).toBe(false);
  expect(isAnimatedGif(new Uint8Array([...start, ...frameCount, ...frameCount, 0x3b]))).toBe(true);
  expect(isAnimatedGif(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
});

test("M86: fallback ids of blocks without ids do not clash across pages", () => {
  expect(fallbackId("FAQ", "", 2)).toBe("FAQ-2");
  expect(fallbackId("FAQ", "hakkimizda", 2)).not.toBe(fallbackId("FAQ", "", 2));
  expect(fallbackId("FAQ", "hakkimizda", 2)).not.toBe(fallbackId("FAQ", "iletisim", 2));
});

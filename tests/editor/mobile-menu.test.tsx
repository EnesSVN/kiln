import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, expect, test } from "vitest";
import { MENU_SCRIPT, MenuPanel, MenuTrigger, menuIds } from "@/lib/MobileMenu";

// M79: the menu works with :target without JS; with JS, the inline script
// adds state announcements, focus handling and Escape. jsdom does not run
// inline scripts from innerHTML, so the script is evaluated by hand.
// M25: the background lock only at widths where the menu is visible.

const ids = menuIds("u1");
const links = [
  { label: "Hizmetler", href: "#hizmetler" },
  { label: "İletişim", href: "/iletisim" },
];

// Waits for the hash change the step caused (the menu script reacts to it
// first, having listened earlier), not for a fixed time that a busy machine
// can overrun.
const waitForHash = () =>
  new Promise<void>((resolve) => {
    const done = () => setTimeout(resolve, 0);
    const fallback = setTimeout(done, 2000);
    addEventListener("hashchange", () => (clearTimeout(fallback), done()), { once: true });
  });
const trigger = () => document.querySelector<HTMLAnchorElement>("[data-menu-open]")!;
const close = () => document.querySelector<HTMLAnchorElement>("[data-menu-close]")!;
const panel = () => document.getElementById(ids.panel)!;
const tab = (shiftKey = false) =>
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey, bubbles: true, cancelable: true }));

beforeAll(() => {
  document.body.innerHTML =
    renderToStaticMarkup(
      <header>
        <MenuTrigger panelId={ids.panel} lang="tr" />
        <MenuPanel ids={ids} logo="Kepenk" links={links} lang="tr" />
      </header>,
    ) + '<section id="hizmetler">Hizmetler</section>';
  // Even with two headers on the page, the script is set up once.
  new Function(MENU_SCRIPT)();
  new Function(MENU_SCRIPT)();
});

test("M79: the markup is in the server output, the script next to the panel", () => {
  expect(trigger().getAttribute("aria-controls")).toBe(ids.panel);
  expect(panel().getAttribute("role")).toBe("dialog");
  expect(panel().getAttribute("aria-modal")).toBe("true");
  expect(panel().getAttribute("aria-label")).toBeTruthy();
  expect(document.querySelector(".lg\\:hidden > script")).not.toBeNull();
  expect(trigger().getAttribute("aria-expanded")).toBe("false");
});

test("M79: opening announces the state; focus stays on the close button and in the panel", async () => {
  trigger().click();
  await waitForHash();
  expect(location.hash).toBe(`#${ids.panel}`);
  expect(trigger().getAttribute("aria-expanded")).toBe("true");
  expect(document.activeElement).toBe(close());

  const focusable = panel().querySelectorAll<HTMLElement>("a[href]");
  const last = focusable[focusable.length - 1];
  last.focus();
  tab();
  expect(document.activeElement, "forward from the last: wraps to the first").toBe(close());
  tab(true);
  expect(document.activeElement, "back from the first: wraps to the last").toBe(last);
});

test("M79: Escape closes the menu and focus returns to the menu button", async () => {
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  await waitForHash();
  expect(location.hash).toBe(`#${ids.closed}`);
  expect(trigger().getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(trigger());
});

test("M79: going to a section from the menu closes the menu without pulling focus back", async () => {
  trigger().click();
  await waitForHash();
  expect(trigger().getAttribute("aria-expanded")).toBe("true");
  panel().querySelector<HTMLAnchorElement>('a[href="#hizmetler"]')!.click();
  await waitForHash();
  expect(trigger().getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).not.toBe(trigger());
});

test.each(["app/globals.css", "template/app/globals.css.tpl"])(
  "M25: %s arka plan kilidi yalnızca lg altında",
  (file) => {
    const css = readFileSync(file, "utf8");
    const i = css.indexOf("html:has(.mobile-menu:target)");
    expect(i).toBeGreaterThan(-1);
    const once = css.slice(0, i);
    const opening = once.lastIndexOf("@media (width < 64rem) {");
    expect(opening, "the lock is inside a media query").toBeGreaterThan(-1);
    // The media query must not have been closed before the lock.
    const between = once.slice(opening);
    const open = (between.match(/\{/g) ?? []).length;
    const closeCount = (between.match(/\}/g) ?? []).length;
    expect(open).toBeGreaterThan(closeCount);
  },
);

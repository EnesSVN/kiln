import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, expect, test } from "vitest";
import { MENU_SCRIPT, MenuPanel, MenuTrigger, menuIds } from "@/lib/MobileMenu";

// M79: menü JS'siz :target ile çalışıyor; JS varsa satır içi script durum
// bildirimi, odak yönetimi ve Escape ekliyor. jsdom satır içi script'i
// innerHTML'den çalıştırmadığı için script elle değerlendiriliyor.
// M25: arka plan kilidi yalnızca menünün göründüğü genişlikte.

const ids = menuIds("u1");
const baglantilar = [
  { label: "Hizmetler", href: "#hizmetler" },
  { label: "İletişim", href: "/iletisim" },
];

const hashBekle = () => new Promise((r) => setTimeout(r, 20));
const tetik = () => document.querySelector<HTMLAnchorElement>("[data-kiln-menu-ac]")!;
const kapat = () => document.querySelector<HTMLAnchorElement>("[data-kiln-menu-kapat]")!;
const panel = () => document.getElementById(ids.panel)!;
const tab = (shiftKey = false) =>
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey, bubbles: true, cancelable: true }));

beforeAll(() => {
  document.body.innerHTML =
    renderToStaticMarkup(
      <header>
        <MenuTrigger panelId={ids.panel} lang="tr" />
        <MenuPanel ids={ids} logo="Kepenk" links={baglantilar} lang="tr" />
      </header>,
    ) + '<section id="hizmetler">Hizmetler</section>';
  // Sayfada iki başlık olsa da script bir kez kuruluyor.
  new Function(MENU_SCRIPT)();
  new Function(MENU_SCRIPT)();
});

test("M79: işaretler sunucu çıktısında, script panelin yanında", () => {
  expect(tetik().getAttribute("aria-controls")).toBe(ids.panel);
  expect(panel().getAttribute("role")).toBe("dialog");
  expect(panel().getAttribute("aria-modal")).toBe("true");
  expect(panel().getAttribute("aria-label")).toBeTruthy();
  expect(document.querySelector(".lg\\:hidden > script")).not.toBeNull();
  expect(tetik().getAttribute("aria-expanded")).toBe("false");
});

test("M79: açılınca durum bildiriliyor, odak kapatma düğmesinde ve panelde kalıyor", async () => {
  tetik().click();
  await hashBekle();
  expect(location.hash).toBe(`#${ids.panel}`);
  expect(tetik().getAttribute("aria-expanded")).toBe("true");
  expect(document.activeElement).toBe(kapat());

  const odaklanabilir = panel().querySelectorAll<HTMLElement>("a[href]");
  const son = odaklanabilir[odaklanabilir.length - 1];
  son.focus();
  tab();
  expect(document.activeElement, "sondan ileri: başa dönüyor").toBe(kapat());
  tab(true);
  expect(document.activeElement, "baştan geri: sona dönüyor").toBe(son);
});

test("M79: Escape menüyü kapatıyor, odak menü düğmesine dönüyor", async () => {
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  await hashBekle();
  expect(location.hash).toBe(`#${ids.kapali}`);
  expect(tetik().getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(tetik());
});

test("M79: menüden bölüme gidilince menü kapanıyor, odak geri çekilmiyor", async () => {
  tetik().click();
  await hashBekle();
  expect(tetik().getAttribute("aria-expanded")).toBe("true");
  panel().querySelector<HTMLAnchorElement>('a[href="#hizmetler"]')!.click();
  await hashBekle();
  expect(tetik().getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).not.toBe(tetik());
});

test.each(["app/globals.css", "template/app/globals.css.tpl"])(
  "M25: %s arka plan kilidi yalnızca lg altında",
  (dosya) => {
    const css = readFileSync(dosya, "utf8");
    const i = css.indexOf("html:has(.kiln-menu:target)");
    expect(i).toBeGreaterThan(-1);
    const once = css.slice(0, i);
    const acilis = once.lastIndexOf("@media (width < 64rem) {");
    expect(acilis, "kilit bir medya sorgusunun içinde").toBeGreaterThan(-1);
    // Medya sorgusu kilitten önce kapanmamış olmalı.
    const arada = once.slice(acilis);
    const ac = (arada.match(/\{/g) ?? []).length;
    const kapa = (arada.match(/\}/g) ?? []).length;
    expect(ac).toBeGreaterThan(kapa);
  },
);

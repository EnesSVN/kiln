import { renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { DEMOLAR } from "@/app/edit/edit-utils";
import { useCanvasWarnings } from "@/app/edit/hooks/useCanvasWarnings";
import { setLang } from "@/lib/lang-store";
import { SiteSchema, parseSite, semaDiliniAyarla } from "@/lib/schema";
import type { Site } from "@/lib/types";
import { yedekKimlik } from "@/puck/adapter";
import { createPuckConfig } from "@/puck/config";
import { temadanBaslangic } from "@/puck/fields/ResponsiveNumberField";
import { hareketliGifMi } from "@/puck/fields/image-io";
import { act, dugme, editoruAc, fireEvent, kayitliSite, screen, waitFor, within } from "./yardimci";

afterEach(() => {
  act(() => setLang("en"));
  semaDiliniAyarla("en");
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.querySelectorAll("iframe").forEach((f) => f.remove());
});

function siteBaglantili(hrefler: string[]): Site {
  const site = parseSite(DEMOLAR.kepenk);
  return {
    ...site,
    pages: [
      {
        ...site.pages[0],
        nodes: hrefler.map((href, i) => ({ id: `b${i}`, type: "CTA", props: { button: { label: `Git ${i}`, href } } })),
      },
    ],
  };
}

test("M34: ölü bağlantı uyarısı kapatılınca gizli kalıyor, yeni bir ölü bağlantı çıkınca geri geliyor", () => {
  const { result, rerender } = renderHook(({ site }) => useCanvasWarnings(site, ""), {
    initialProps: { site: siteBaglantili(["#yok"]) },
  });
  expect(result.current.oluBaglantilar).toHaveLength(1);
  act(() => result.current.kapatOlu());
  expect(result.current.oluBaglantilar).toHaveLength(0);
  // Aynı sorun: gizli kalıyor.
  rerender({ site: siteBaglantili(["#yok"]) });
  expect(result.current.oluBaglantilar).toHaveLength(0);
  // Yeni bir ölü bağlantı: uyarı geri geliyor.
  rerender({ site: siteBaglantili(["#yok", "#baska"]) });
  expect(result.current.oluBaglantilar).toHaveLength(2);
});

test("M34: h1 uyarısı kapatılınca bir sonraki sayımda geri gelmiyor, yeni h1'de geliyor", () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  const iframe = document.createElement("iframe");
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument!;
  const h1Ekle = () => doc.body.appendChild(doc.createElement("h1"));
  h1Ekle();
  h1Ekle();
  const { result } = renderHook(() => useCanvasWarnings(null, ""));
  act(() => vi.advanceTimersByTime(1300));
  expect(result.current.h1Sayisi).toBe(2);
  act(() => result.current.kapatH1());
  expect(result.current.h1Sayisi).toBe(1);
  act(() => vi.advanceTimersByTime(5000));
  expect(result.current.h1Sayisi).toBe(1);
  h1Ekle();
  act(() => vi.advanceTimersByTime(1300));
  expect(result.current.h1Sayisi).toBe(3);
});

/* ------------------------------------------------------ M73 · metinler */

test("M73: doğrulama iletileri arayüzün dilinde", () => {
  const site = parseSite(DEMOLAR.kepenk);
  const bozuk = { ...site, pages: [{ ...site.pages[0], post: { date: "17.12.2026" } }] };
  semaDiliniAyarla("en");
  const en = SiteSchema.safeParse(bozuk);
  expect(en.success).toBe(false);
  expect(en.error!.issues.map((i) => i.message)).toContain("date must be YYYY-MM-DD");
  semaDiliniAyarla("tr");
  const tr = SiteSchema.safeParse(bozuk);
  expect(tr.error!.issues.map((i) => i.message)).toContain("tarih YYYY-AA-GG olmalı");
  // Zod'un kendi iletileri de Türkçe.
  const tip = SiteSchema.safeParse({ ...site, meta: { ...site.meta, title: 42 } });
  expect(tip.error!.issues[0].message).not.toMatch(/expected/i);
  // Ana sayfa yoksa da iki dilde.
  const anasiz = { ...site, pages: [{ ...site.pages[0], slug: "x" }] };
  expect(SiteSchema.safeParse(anasiz).error!.issues.map((i) => i.message).join()).toMatch(/kez var/);
  semaDiliniAyarla("en");
  expect(SiteSchema.safeParse(anasiz).error!.issues.map((i) => i.message).join()).toMatch(/appears 0 times/);
});

test("M73: sayfanın dili arayüzün dilini izliyor, boş tuvalde demoların adı görünüyor", async () => {
  await editoruAc();
  expect(document.documentElement.lang).toBe("en");
  // Demo düğmeleri kimlik değil sitenin adı.
  expect(screen.getByRole("button", { name: "Demir Kepenk Sistemleri" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "kepenk" })).toBeNull();
  fireEvent.change(screen.getByRole("combobox", { name: "Language" }), { target: { value: "tr" } });
  await screen.findByRole("button", { name: "Sayfalar" });
  expect(document.documentElement.lang).toBe("tr");
});

test("M73: menüden açılan site artık yoksa doğru neden söyleniyor", async () => {
  await editoruAc();
  blokEkleVeKaydet();
  const ilk = await kayitliSite();
  fireEvent.click(dugme("Sites"));
  fireEvent.click(screen.getByRole("menuitem", { name: "+ New site" }));
  await waitFor(async () => expect((await kayitliSite()).id).not.toBe(ilk.id));
  fireEvent.click(dugme("Sites"));
  const oge = within(screen.getByRole("menu"))
    .getAllByRole("menuitem")
    .find((m) => m.textContent === ilk.meta.title)!;
  // Başka bir sekme siteyi sildi.
  const siteler = JSON.parse(localStorage.getItem("kiln:sites")!);
  delete siteler[ilk.id];
  localStorage.setItem("kiln:sites", JSON.stringify(siteler));
  await act(async () => {
    fireEvent.click(oge);
  });
  await screen.findByText("This site is no longer saved in this browser");
  expect(screen.queryByText(/does not match the schema/)).toBeNull();
});

function blokEkleVeKaydet() {
  const oge = screen.getByTestId("drawer-item:CTA");
  fireEvent.click(oge.querySelector("[class*='DrawerItem-name']") ?? oge);
}

test("M81: dizi öğesinin boş özeti İngilizce arayüzde İngilizce", () => {
  const en = createPuckConfig("en");
  const tr = createPuckConfig("tr");
  type Ozetli = { getItemSummary: (o: unknown, i?: number) => string };
  const ozet = (c: typeof en, blok: string, alan: string) =>
    (c.components[blok].fields as Record<string, Ozetli>)[alan].getItemSummary;
  expect(ozet(en, "FAQ", "items")({ question: "" }, 0)).toBe("Question");
  expect(ozet(en, "Team", "members")({ name: "" }, 0)).toBe("Person");
  expect(ozet(tr, "FAQ", "items")({ question: "" }, 0)).toBe("Soru");
  // Kullanıcının yazdığı metne dokunulmuyor.
  expect(ozet(en, "FAQ", "items")({ question: "Ne zaman?" }, 0)).toBe("Ne zaman?");
});

/* ---------------------------------------------------- M82 · iç boşluk */

test("M82: 'Özel' iç boşluk temanın değeriyle başlıyor, 0 ile değil", () => {
  expect(temadanBaslangic("normal", "section")).toEqual({ base: 32, md: 64, lg: 96 });
  expect(temadanBaslangic("wide", "section")).toEqual({ base: 48, md: 96, lg: 96 });
  expect(temadanBaslangic("compact", "band")).toEqual({ base: 8, md: 16 });
  expect(temadanBaslangic(undefined, "section").base).toBeGreaterThan(0);
});

test("M82: editörde 'Özel'e geçince blok kenara yapışmıyor", async () => {
  await editoruAc();
  blokEkleVeKaydet();
  const cta = await waitFor(() => {
    const e = document.querySelector("[data-puck-component^='CTA-']") as HTMLElement | null;
    if (!e) throw new Error("yok");
    return e;
  });
  fireEvent.click(cta);
  fireEvent.click(await screen.findByRole("button", { name: "Custom" }));
  const site = await kayitliSite();
  const padding = site.pages[0].nodes.find((n) => n.type === "CTA")!.props.padding;
  expect(padding).not.toBe(0);
  expect(padding).toMatchObject({ base: expect.any(Number) });
  expect((padding as { base: number }).base).toBeGreaterThan(0);
});

/* --------------------------------------------------- M74 · klavye */

test("M74: kod alanında Tab girinti ekliyor ama Esc+Tab ve Shift+Tab alandan çıkıyor", async () => {
  await editoruAc();
  fireEvent.click(
    screen.getAllByRole("button", { name: "Your blocks" }).find((b) => !b.closest("[class*='Drawer']") && !b.closest("[class*='Sidebar']"))!,
  );
  const panel = within(screen.getByRole("complementary", { name: "Your blocks" }));
  fireEvent.click(panel.getByRole("button", { name: "+ New block" }));
  const kod = panel.getByRole("textbox") as HTMLTextAreaElement;
  expect(kod.getAttribute("aria-describedby")).toBeTruthy();
  // Tab: girinti, odak yerinde.
  expect(fireEvent.keyDown(kod, { key: "Tab" })).toBe(false);
  // Shift+Tab: tarayıcıya bırakılıyor.
  expect(fireEvent.keyDown(kod, { key: "Tab", shiftKey: true })).toBe(true);
  // Esc, sonra Tab: tarayıcıya bırakılıyor; bir sonraki Tab yine girinti.
  fireEvent.keyDown(kod, { key: "Escape" });
  expect(fireEvent.keyDown(kod, { key: "Tab" })).toBe(true);
  expect(fireEvent.keyDown(kod, { key: "Tab" })).toBe(false);
});

test("M74: site menüsü klavyeyle kullanılabiliyor", async () => {
  await editoruAc();
  const tetik = dugme("Sites");
  fireEvent.click(tetik);
  const menu = screen.getByRole("menu");
  const dugmeler = [...menu.querySelectorAll("button")];
  await waitFor(() => expect(document.activeElement).toBe(dugmeler[0]));
  fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
  expect(document.activeElement).toBe(dugmeler[1]);
  fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
  fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
  expect(document.activeElement).toBe(dugmeler[dugmeler.length - 1]);
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  expect(screen.queryByRole("menu")).toBeNull();
  expect(document.activeElement).toBe(tetik);
});

test("M74: tema kaydırıcılarının adı var, çekmecedeki blok klavyeyle ekleniyor", async () => {
  await editoruAc();
  fireEvent.click(dugme("Theme"));
  expect(screen.getByRole("slider", { name: "Type size: Heading 1" })).toBeTruthy();
  expect(screen.getByRole("slider", { name: "Corner radius" })).toBeTruthy();
  const oge = screen.getByTestId("drawer-item:FAQ").querySelector("[role='button']") as HTMLElement;
  expect(oge.tabIndex).toBe(0);
  fireEvent.keyDown(oge, { key: "Enter" });
  await waitFor(() => expect(document.querySelector("[data-puck-component^='FAQ-']")).toBeTruthy());
});

test("M74: ⌘S tuvalin iframe'inden de kaydediyor", async () => {
  await editoruAc();
  const iframe = document.createElement("iframe");
  document.body.appendChild(iframe);
  await waitFor(() => {
    const olay = new (iframe.contentWindow as unknown as typeof globalThis).KeyboardEvent("keydown", { key: "s", metaKey: true, cancelable: true });
    iframe.contentWindow!.dispatchEvent(olay);
    expect(olay.defaultPrevented).toBe(true);
  });
});

/* ------------------------------------------------ M86 · küçükler */

test("M86: hareketli GIF tanınıyor, tek kareli GIF tanınmıyor", () => {
  const bas = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0, 1, 0, 0, 0, 0];
  const kare = [0x21, 0xf9, 0x04, 0, 0, 0, 0, 0, 0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x4c, 0x01, 0];
  expect(hareketliGifMi(new Uint8Array([...bas, ...kare, 0x3b]))).toBe(false);
  expect(hareketliGifMi(new Uint8Array([...bas, ...kare, ...kare, 0x3b]))).toBe(true);
  expect(hareketliGifMi(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
});

test("M86: kimliksiz blokların yedek kimliği sayfalar arasında çakışmıyor", () => {
  expect(yedekKimlik("FAQ", "", 2)).toBe("FAQ-2");
  expect(yedekKimlik("FAQ", "hakkimizda", 2)).not.toBe(yedekKimlik("FAQ", "", 2));
  expect(yedekKimlik("FAQ", "hakkimizda", 2)).not.toBe(yedekKimlik("FAQ", "iletisim", 2));
});

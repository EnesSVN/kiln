import { afterEach, expect, test, vi } from "vitest";
import { DEMOLAR, bildirimSec } from "@/app/edit/edit-utils";
import { parseSite } from "@/lib/schema";
import { SITES_STORAGE_KEY, listSites, loadSite, saveSite } from "@/lib/storage";
import type { Site } from "@/lib/types";
import { act, blokEkle, editoruAc, fireEvent, kayitliSite, screen, tuvalde, waitFor } from "./yardimci";

afterEach(() => vi.restoreAllMocks());

// Adım 25 · kayıt akışı: M38, M63, M67, M71, M72.

const menu = () => fireEvent.click(screen.getByRole("button", { name: /^(Sites|Siteler)/ }));
const bekle = (ms: number) => act(() => new Promise((r) => setTimeout(r, ms)));

function kodBlokluSite(): Site {
  return {
    ...parseSite(DEMOLAR.kepenk),
    id: "eski-musteri",
    custom: [{ name: "Kutu", source: "export default function Kutu() {\n  return <section>k</section>;\n}\n" }],
    locked: [parseSite(DEMOLAR.kepenk).pages[0].nodes[0].id],
  } as Site;
}

test("M38: yeni site önceki sitenin kod bloklarını ve kilitlerini taşımıyor", async () => {
  saveSite(kodBlokluSite());
  await editoruAc();
  menu();
  fireEvent.click(screen.getByRole("menuitem", { name: "+ New site" }));
  // Tuval yeni (boş) siteyle yeniden kurulsun, sonra blok eklensin.
  await waitFor(() => expect(document.querySelector("[data-puck-component]")).toBeNull(), { timeout: 15000 });
  blokEkle("CTA");
  await tuvalde("CTA");
  const yeni = await kayitliSite();
  expect(yeni.id).not.toBe("eski-musteri");
  expect(yeni.custom).toBeUndefined();
  expect(yeni.locked).toBeUndefined();
});

test("M38: sıfırdan başla kod bloklarını ve kilitleri de siliyor", async () => {
  saveSite(kodBlokluSite());
  await editoruAc();
  vi.spyOn(window, "confirm").mockReturnValue(true);
  fireEvent.click(screen.getByRole("button", { name: "Start over" }));
  await waitFor(() => expect(document.querySelector("[data-puck-component]")).toBeNull(), { timeout: 15000 });
  blokEkle("CTA");
  await tuvalde("CTA");
  const site = await kayitliSite();
  expect(site.id).toBe("eski-musteri");
  expect(site.custom).toBeUndefined();
  expect(site.locked).toBeUndefined();
});

test("M63: son düzenlemeden hemen sonra silinen açık site geri dirilmiyor", async () => {
  await editoruAc();
  blokEkle("CTA");
  await tuvalde("CTA");
  const silinecek = (await kayitliSite()).id;
  saveSite({ ...parseSite(DEMOLAR.kepenk), id: "kalan", meta: { ...parseSite(DEMOLAR.kepenk).meta, title: "Kalan" } });
  // kayitliSite geçerli kaydı değiştirdi; açık site hâlâ "silinecek".
  blokEkle("FAQ");
  await tuvalde("FAQ");
  vi.spyOn(window, "confirm").mockReturnValue(true);
  menu();
  const sil = screen
    .getAllByRole("button")
    .find((b) => b.getAttribute("aria-label")?.startsWith("Delete") && !b.getAttribute("aria-label")?.includes("Kalan"));
  expect(sil).toBeTruthy();
  fireEvent.click(sil!);
  await bekle(800);
  expect(listSites().map((s) => s.id)).not.toContain(silinecek);
  expect(loadSite()?.id).toBe("kalan");
});

test("M72: silinemeyen site yerinde kalıyor ve kullanıcıya söyleniyor", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await editoruAc();
  blokEkle("CTA");
  const acik = (await kayitliSite()).id;
  const asil = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, k, v) {
    if (k === SITES_STORAGE_KEY) throw new DOMException("yok", "SecurityError");
    return asil.call(this, k, v);
  });
  vi.spyOn(window, "confirm").mockReturnValue(true);
  menu();
  fireEvent.click(screen.getAllByRole("button").find((b) => b.getAttribute("aria-label")?.startsWith("Delete"))!);
  await screen.findByText("Could not delete the site.");
  expect(listSites().map((s) => s.id)).toContain(acik);
  await tuvalde("CTA");
});

test("M67: başka sekme FARKLI bir siteyi kaydedince ikinci sekme uyarısı çıkmıyor", async () => {
  await editoruAc();
  blokEkle("CTA");
  const acik = await kayitliSite();
  const once = localStorage.getItem(SITES_STORAGE_KEY);
  const harita = JSON.parse(once!);
  const baskasi = { ...harita, baska: { ...acik, id: "baska" } };
  await act(async () => {
    window.dispatchEvent(
      new StorageEvent("storage", { key: SITES_STORAGE_KEY, oldValue: once, newValue: JSON.stringify(baskasi) }),
    );
  });
  expect(screen.queryByText("Kiln is open in another tab")).toBeNull();

  // Açık siteyi değiştiren yazma uyarıyı gösteriyor.
  const degisen = { ...baskasi, [acik.id]: { ...acik, meta: { ...acik.meta, title: "Öbür sekme" } } };
  await act(async () => {
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: SITES_STORAGE_KEY,
        oldValue: JSON.stringify(baskasi),
        newValue: JSON.stringify(degisen),
      }),
    );
  });
  await screen.findByText("Kiln is open in another tab");
});

test("M71: kayıt hatası şeridini ardından gelen bilgi iletisi ezmiyor; kapatmak ve yeni hata geçiyor", () => {
  const hata = { kind: "error" as const, title: "Not saved", kalici: true };
  const bilgi = { kind: "info" as const, title: "Loaded" };
  expect(bildirimSec(hata, bilgi)).toBe(hata);
  expect(bildirimSec(hata, null)).toBe(null);
  const yeniHata = { kind: "error" as const, title: "Başka" };
  expect(bildirimSec(hata, yeniHata)).toBe(yeniHata);
  expect(bildirimSec({ kind: "error", title: "x" }, bilgi)).toBe(bilgi);
});

test("M71: kaydedilemeyen dosya açılınca 'Yüklendi' iletisi 'Kaydedilmedi' şeridini ezmiyor", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await editoruAc();
  const asil = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, k, v) {
    if (k === SITES_STORAGE_KEY) throw new DOMException("dolu", "QuotaExceededError");
    return asil.call(this, k, v);
  });
  const dosya = { ...parseSite(DEMOLAR.kepenk), id: "dosyadan" };
  await act(async () => {
    const girdi = document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
    fireEvent.change(girdi, {
      target: { files: [new File([JSON.stringify(dosya)], "s.json", { type: "application/json" })] },
    });
  });
  await waitFor(() => expect(screen.getAllByText("Not saved").length).toBeGreaterThan(0));
  expect(screen.queryByText(/^Loaded:/)).toBeNull();
});

test("M96: sıfırdan başla site dilini değiştirecekse onay metni bunu söylüyor", async () => {
  // Arayüz İngilizce, kepenk Türkçe: dil değişecek.
  saveSite(kodBlokluSite());
  await editoruAc();
  const onay = vi.spyOn(window, "confirm").mockReturnValue(false);
  fireEvent.click(screen.getByRole("button", { name: "Start over" }));
  expect(onay).toHaveBeenCalledTimes(1);
  expect(onay.mock.calls[0][0]).toMatch(/language also changes to English/);
  // Vazgeçildi: site ve dili olduğu gibi.
  expect(loadSite()?.meta.lang).toBe("tr");
});

test("M96: dil aynıysa onay metninde dil cümlesi yok", async () => {
  const site = kodBlokluSite();
  saveSite({ ...site, meta: { ...site.meta, lang: "en" } });
  await editoruAc();
  const onay = vi.spyOn(window, "confirm").mockReturnValue(false);
  fireEvent.click(screen.getByRole("button", { name: "Start over" }));
  expect(onay).toHaveBeenCalledTimes(1);
  expect(onay.mock.calls[0][0]).not.toMatch(/language/);
});

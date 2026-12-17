import { afterEach, expect, test, vi } from "vitest";
import { SITES_STORAGE_KEY, loadSite } from "@/lib/storage";
import { act, blokEkle, dugme, editoruAc, fireEvent, kayitliSite, screen, tuvalde, waitFor } from "./yardimci";

afterEach(() => vi.restoreAllMocks());

/** Sites menüsünü açar. */
const menu = () => fireEvent.click(screen.getByRole("button", { name: /^(Sites|Siteler)/ }));

test("M5: 60 karakterden uzun yeni ad kesiliyor, site yeniden açılınca okunuyor", async () => {
  const ilk = await editoruAc();
  blokEkle("FAQ");
  await tuvalde("FAQ");
  vi.spyOn(window, "prompt").mockReturnValue(`  ${"Ç".repeat(75)}  `);
  menu();
  fireEvent.click(screen.getByRole("menuitem", { name: "Rename this site…" }));
  const site = await kayitliSite();
  expect(site.meta.title).toBe("Ç".repeat(60));

  ilk.unmount();
  await editoruAc();
  // Boş site değil, aynı site açıldı.
  expect(loadSite()?.id).toBe(site.id);
  await tuvalde("FAQ");
});

/** localStorage'a site yazımını kota hatasıyla düşürür; geri almak için döner. */
function kotayiDoldur() {
  const asil = Storage.prototype.setItem;
  const casus = vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, k, v) {
    if (k === SITES_STORAGE_KEY) throw new DOMException("dolu", "QuotaExceededError");
    return asil.call(this, k, v);
  });
  return () => casus.mockRestore();
}

test("M6: kota hatasından sonra ⌘S yeniden yazmayı deniyor", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await editoruAc();
  const ac = kotayiDoldur();
  blokEkle("FAQ");
  await tuvalde("FAQ");
  // Gecikmeli kayıt kotaya takıldı.
  await waitFor(() => expect(screen.getAllByText("Not saved").length).toBeGreaterThan(0), { timeout: 5000 });
  expect(loadSite()?.pages[0].nodes.some((n) => n.type === "FAQ") ?? false).toBe(false);

  // Yer açıldı (ör. kullanıcı eski bir siteyi sildi), ⌘S.
  ac();
  await act(async () => {
    fireEvent.keyDown(window, { key: "s", metaKey: true });
  });
  expect(loadSite()?.pages[0].nodes.some((n) => n.type === "FAQ")).toBe(true);
});

test("M6: kaydedilemeyen değişiklik varken yeni site açmak onay istiyor", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await editoruAc();
  blokEkle("CTA");
  await tuvalde("CTA");
  const once = (await kayitliSite()).id;
  kotayiDoldur();
  blokEkle("FAQ");
  await tuvalde("FAQ");
  await waitFor(() => expect(screen.getAllByText("Not saved").length).toBeGreaterThan(0), { timeout: 5000 });

  const onay = vi.spyOn(window, "confirm").mockReturnValue(false);
  menu();
  fireEvent.click(screen.getByRole("menuitem", { name: "+ New site" }));
  expect(onay).toHaveBeenCalledWith(expect.stringContaining("could not be saved"));
  // "Hayır": açık site ve tuvaldeki iş yerinde.
  await tuvalde("FAQ");
  expect(dugme(/^(Sites|Siteler)/)).toBeTruthy();
  expect(loadSite()?.id).toBe(once);
});

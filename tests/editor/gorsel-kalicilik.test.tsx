import { afterEach, expect, test, vi } from "vitest";
import { SITES_STORAGE_KEY } from "@/lib/storage";
import { act, blokEkle, editoruAc, fireEvent, kayitliSite, screen, waitFor, within } from "./yardimci";

afterEach(() => vi.restoreAllMocks());

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="red"/></svg>';

async function heroSec() {
  const el = await waitFor(() => {
    const e = document.querySelector("[data-puck-component^='HeroSplit-']") as HTMLElement | null;
    if (!e) throw new Error("yok");
    return e;
  });
  await act(async () => {
    fireEvent.click(el);
  });
  return el;
}

async function dosyaYukle(dosya: File) {
  const girdi = document.querySelector("input[type=file][accept='image/*']") as HTMLInputElement;
  expect(girdi).toBeTruthy();
  await act(async () => {
    fireEvent.change(girdi, { target: { files: [dosya] } });
  });
}

/** Ham kayıt: localStorage'daki metin. */
const hamKayit = () => localStorage.getItem(SITES_STORAGE_KEY) ?? "";

test("SVG yükleniyor, IndexedDB'ye yazılıyor ve sayfa yenilenince geri geliyor", async () => {
  const ilk = await editoruAc();
  blokEkle("HeroSplit");
  await heroSec();
  await dosyaYukle(new File([SVG], "kirmizi-kutu.svg", { type: "image/svg+xml" }));

  // Tuvalde görsel görünüyor, alt metni dosya adından.
  const img = await waitFor(() => {
    const i = document.querySelector("[data-puck-component^='HeroSplit-'] img") as HTMLImageElement | null;
    if (!i?.getAttribute("src")?.startsWith("data:image/svg+xml")) throw new Error("görsel yok");
    return i;
  });
  expect(img.alt).toBe("kirmizi-kutu");
  // Hero görseli sayfanın en büyük öğesi: bilerek hemen yükleniyor (lib/Media.tsx).
  expect(img.getAttribute("loading")).toBe("eager");

  // Kayıtta data URI değil, IndexedDB başvurusu duruyor.
  await waitFor(() => {
    expect(hamKayit()).toContain("kiln-img:");
    expect(hamKayit()).not.toContain("data:image");
  });

  // Sayfayı "yenile": editörü kapatıp yeniden aç.
  ilk.unmount();
  await editoruAc();
  const geri = await waitFor(() => {
    const i = document.querySelector("[data-puck-component^='HeroSplit-'] img") as HTMLImageElement | null;
    if (!i?.getAttribute("src")?.startsWith("data:image/svg+xml")) throw new Error("görsel geri gelmedi");
    return i;
  });
  expect(geri.alt).toBe("kirmizi-kutu");
});

test("fotoğraf 400/800/1600 genişliklerinde WebP'ye çevriliyor", async () => {
  // jsdom resim çözemiyor ve canvas çizemiyor: yalnızca bu iki tarayıcı
  // işlevi taklit ediliyor, gerisi editörün kendi yolu.
  const cizimler: number[] = [];
  vi.stubGlobal("createImageBitmap", async () => ({ width: 2400, height: 1200, close() {} }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    cizimler.push(this.width);
    return { drawImage() {}, imageSmoothingEnabled: true, imageSmoothingQuality: "high" } as never;
  });
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (this: HTMLCanvasElement, cb) {
    cb(new Blob([`webp-${this.width}`], { type: "image/webp" }));
  });

  await editoruAc();
  blokEkle("HeroSplit");
  await heroSec();
  await dosyaYukle(new File(["png"], "atolye.png", { type: "image/png" }));
  const site = await kayitliSite();
  const gorsel = site.pages[0].nodes[0].props.image as { src: string; alt: string; sources?: { w: number }[] };
  expect(cizimler).toEqual([400, 800, 1600]);
  expect(gorsel.sources?.map((s) => s.w)).toEqual([400, 800, 1600]);
  expect(gorsel.alt).toBe("atolye");
});

test("görsel olmayan dosya reddediliyor", async () => {
  await editoruAc();
  blokEkle("HeroSplit");
  await heroSec();
  await dosyaYukle(new File(["%PDF"], "fatura.pdf", { type: "application/pdf" }));
  expect(screen.getAllByText(/application\/pdf/).length).toBeGreaterThan(0);
});

test("yazılan metin sayfa yenilenince kaybolmuyor, kaydedilmemiş değişiklik çıkışta yazılıyor", async () => {
  const ilk = await editoruAc();
  blokEkle("FAQ");
  await kayitliSite();
  const el = document.querySelector("[data-puck-component^='FAQ-']") as HTMLElement;
  await act(async () => {
    fireEvent.click(el);
  });
  fireEvent.change(screen.getAllByLabelText("Section title")[0], { target: { value: "Kalıcı başlık" } });
  // Puck alan değişikliğini kısa bir süre sonra bildiriyor; editörün kendi
  // kaydı ise yarım saniye bekliyor. O beklemenin içinde sekme kapanıyor.
  await act(() => new Promise((r) => setTimeout(r, 250)));
  expect(hamKayit()).not.toContain("Kalıcı başlık");
  fireEvent(window, new Event("beforeunload"));
  expect(hamKayit()).toContain("Kalıcı başlık");
  ilk.unmount();
  await editoruAc();
  await waitFor(() =>
    expect(document.querySelector("[data-puck-component^='FAQ-']")?.textContent).toContain("Kalıcı başlık"),
  );
});

test("arayüz dili Türkçe'ye geçiyor ve yenilemeden sonra öyle kalıyor", async () => {
  const ilk = await editoruAc();
  fireEvent.change(screen.getByRole("combobox", { name: "Language" }), { target: { value: "tr" } });
  await screen.findByRole("button", { name: "Sayfalar" });
  expect(screen.getByRole("button", { name: "JSON indir" })).toBeTruthy();
  // Çekmecedeki blok adları da Türkçe.
  expect(within(screen.getByTestId("drawer-item:FAQ")).getByText("SSS")).toBeTruthy();
  ilk.unmount();
  await editoruAc();
  expect(screen.getByRole("button", { name: "Sayfalar" })).toBeTruthy();
  fireEvent.change(screen.getByRole("combobox", { name: "Dil" }), { target: { value: "en" } });
  await screen.findByRole("button", { name: "Pages" });
});

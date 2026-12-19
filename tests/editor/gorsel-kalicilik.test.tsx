import { afterEach, expect, test, vi } from "vitest";
import { SITES_STORAGE_KEY } from "@/lib/storage";
import { looksLikeFileName } from "@/puck/fields/ImageField";
import { act, addBlock, openEditor, fireEvent, savedSite, screen, waitFor, within, selectFromMenu } from "./yardimci";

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

async function uploadFile(file: File) {
  const input = document.querySelector("input[type=file][accept='image/*']") as HTMLInputElement;
  expect(input).toBeTruthy();
  await act(async () => {
    fireEvent.change(input, { target: { files: [file] } });
  });
}

/** Ham kayıt: localStorage'daki metin. */
const rawRecord = () => localStorage.getItem(SITES_STORAGE_KEY) ?? "";

test("SVG yükleniyor, IndexedDB'ye yazılıyor ve sayfa yenilenince geri geliyor", async () => {
  const first = await openEditor();
  addBlock("HeroSplit");
  await heroSec();
  await uploadFile(new File([SVG], "kirmizi-kutu.svg", { type: "image/svg+xml" }));

  // M12: alt metni dosya adından DOLMUYOR; boş kalıyor ve uyarı çıkıyor.
  // (İmlecin alt metni kutusuna gitmesi burada denenmiyor: jsdom Puck'ın
  // yan panelindeki alanlara odak vermiyor, elle focus() çağrısı da tutmuyor.)
  // Görselli birden çok alan açık olabiliyor; uyarının en az bir yerde çıkması yeter.
  await waitFor(() => expect(screen.getAllByText(/cannot be downloaded with empty alt text/).length).toBeGreaterThan(0));
  const altInput = screen.getAllByLabelText("Alt text (required)")[0] as HTMLInputElement;
  expect(altInput.value).toBe("");
  fireEvent.change(altInput, { target: { value: "Kırmızı kutu" } });

  // Tuvalde görsel görünüyor, alt metni yazılan.
  const img = await waitFor(() => {
    const i = document.querySelector("[data-puck-component^='HeroSplit-'] img") as HTMLImageElement | null;
    if (!i?.getAttribute("src")?.startsWith("data:image/svg+xml")) throw new Error("görsel yok");
    if (i.alt !== "Kırmızı kutu") throw new Error("alt metni yazılmadı");
    return i;
  });
  expect(img.alt).toBe("Kırmızı kutu");
  // Hero görseli sayfanın en büyük öğesi: bilerek hemen yükleniyor (lib/Media.tsx).
  expect(img.getAttribute("loading")).toBe("eager");

  // Kayıtta data URI değil, IndexedDB başvurusu duruyor.
  await waitFor(() => {
    expect(rawRecord()).toContain("kiln-img:");
    expect(rawRecord()).not.toContain("data:image");
  });

  // Sayfayı "yenile": editörü kapatıp yeniden aç.
  first.unmount();
  await openEditor();
  const back = await waitFor(() => {
    const i = document.querySelector("[data-puck-component^='HeroSplit-'] img") as HTMLImageElement | null;
    if (!i?.getAttribute("src")?.startsWith("data:image/svg+xml")) throw new Error("görsel geri gelmedi");
    return i;
  });
  expect(back.alt).toBe("Kırmızı kutu");
});

test("fotoğraf 400/800/1600 genişliklerinde WebP'ye çevriliyor", async () => {
  // jsdom resim çözemiyor ve canvas çizemiyor: yalnızca bu iki tarayıcı
  // işlevi taklit ediliyor, gerisi editörün kendi yolu.
  const renders: number[] = [];
  vi.stubGlobal("createImageBitmap", async () => ({ width: 2400, height: 1200, close() {} }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    renders.push(this.width);
    return { drawImage() {}, imageSmoothingEnabled: true, imageSmoothingQuality: "high" } as never;
  });
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (this: HTMLCanvasElement, cb) {
    cb(new Blob([`webp-${this.width}`], { type: "image/webp" }));
  });

  await openEditor();
  addBlock("HeroSplit");
  await heroSec();
  await uploadFile(new File(["png"], "atolye.png", { type: "image/png" }));
  const site = await savedSite();
  const image = site.pages[0].nodes[0].props.image as { src: string; alt: string; sources?: { w: number }[] };
  expect(renders).toEqual([400, 800, 1600]);
  expect(image.sources?.map((s) => s.w)).toEqual([400, 800, 1600]);
  expect(image.alt).toBe("");
});

test("görsel olmayan dosya reddediliyor", async () => {
  await openEditor();
  addBlock("HeroSplit");
  await heroSec();
  await uploadFile(new File(["%PDF"], "fatura.pdf", { type: "application/pdf" }));
  expect(screen.getAllByText(/application\/pdf/).length).toBeGreaterThan(0);
});

test("yazılan metin sayfa yenilenince kaybolmuyor, kaydedilmemiş değişiklik çıkışta yazılıyor", async () => {
  const first = await openEditor();
  addBlock("FAQ");
  await savedSite();
  const el = document.querySelector("[data-puck-component^='FAQ-']") as HTMLElement;
  await act(async () => {
    fireEvent.click(el);
  });
  fireEvent.change(screen.getAllByLabelText("Section title")[0], { target: { value: "Kalıcı başlık" } });
  // Puck alan değişikliğini kısa bir süre sonra bildiriyor; editörün kendi
  // kaydı ise yarım saniye bekliyor. O beklemenin içinde sekme kapanıyor.
  await act(() => new Promise((r) => setTimeout(r, 250)));
  expect(rawRecord()).not.toContain("Kalıcı başlık");
  fireEvent(window, new Event("beforeunload"));
  expect(rawRecord()).toContain("Kalıcı başlık");
  first.unmount();
  await openEditor();
  await waitFor(() =>
    expect(document.querySelector("[data-puck-component^='FAQ-']")?.textContent).toContain("Kalıcı başlık"),
  );
});

test("arayüz dili Türkçe'ye geçiyor ve yenilemeden sonra öyle kalıyor", async () => {
  const first = await openEditor();
  selectFromMenu("More", "Türkçe");
  await screen.findByRole("button", { name: "Sayfalar" });
  fireEvent.click(screen.getByRole("button", { name: "Dışa aktar" }));
  expect(screen.getByRole("menuitem", { name: "JSON indir" })).toBeTruthy();
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  // Çekmecedeki blok adları da Türkçe.
  expect(within(screen.getByTestId("drawer-item:FAQ")).getByText("SSS")).toBeTruthy();
  first.unmount();
  await openEditor();
  expect(screen.getByRole("button", { name: "Sayfalar" })).toBeTruthy();
  selectFromMenu("Diğer", "English");
  await screen.findByRole("button", { name: "Pages" });
});

test("M12: görsel kaldırılınca alt metni de gidiyor; dosya adına benzeyen alt metni uyarı veriyor", async () => {
  await openEditor();
  addBlock("HeroSplit");
  await heroSec();
  await uploadFile(new File([SVG], "IMG_2041.svg", { type: "image/svg+xml" }));
  // Görselli birden çok alan açık olabiliyor; uyarının en az bir yerde çıkması yeter.
  await waitFor(() => expect(screen.getAllByText(/cannot be downloaded with empty alt text/).length).toBeGreaterThan(0));
  const altInput = screen.getAllByLabelText("Alt text (required)")[0] as HTMLInputElement;

  // Eski sürümün yazdığı türden bir alt metni: uyarı veriyor.
  fireEvent.change(altInput, { target: { value: "IMG_2041" } });
  expect(screen.getByText("This looks like a file name. Describe what the image shows.")).toBeTruthy();
  fireEvent.change(altInput, { target: { value: "Atölyede tezgah" } });
  expect(screen.queryByText(/looks like a file name/)).toBeNull();

  fireEvent.click(screen.getAllByRole("button", { name: "Remove" })[0]);
  const site = await savedSite();
  expect(site.pages[0].nodes[0].props.image).toMatchObject({ src: "", alt: "" });
});

test("M12: dosya adı sezgisi", () => {
  for (const name of ["IMG_2041", "DSC01234", "Screenshot 2024-05-01 at 10.00", "kepenk.jpg", "PXL_20240501_101010", "20240501_101010", "Ekran Resmi 2024-05-01"]) {
    expect(looksLikeFileName(name), name).toBe(true);
  }
  for (const name of ["", "Atölyede tezgah", "Kepenk 2024 modeli", "Logo", "kepenk-detay"]) {
    expect(looksLikeFileName(name), name).toBe(false);
  }
});

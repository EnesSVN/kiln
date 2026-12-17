import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { blocks } from "@/blocks";
import { act, blokEkle, editoruAc, fireEvent, kayitliSite, screen, waitFor, within } from "./yardimci";

let hatalar: string[] = [];
beforeEach(() => {
  hatalar = [];
  // React'in ve tarayıcının "hata" kanalı: tuvalde çizilirken çıkan her şey.
  vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => {
    const m = a.map(String).join(" ");
    // jsdom sayfa düzeni hesaplamıyor; Puck'ın seçim çerçevesi konumu NaN çıkıyor.
    // Tarayıcıda olmayan bir durum, sayılmıyor.
    // Yalnızca o tek özellik (top) bastırılıyor; başka bir NaN stil hatası
    // gerçek bir hata olabilir ve testte görünmeli.
    if (a[0] === "`NaN` is an invalid value for the `%s` css style property." && a[1] === "top") return;
    hatalar.push(m);
  });
});
afterEach(() => vi.restoreAllMocks());

const sec = async (tip: string) => {
  const el = await waitFor(() => {
    const e = document.querySelector(`[data-puck-component^='${tip}-']`) as HTMLElement | null;
    if (!e) throw new Error(`${tip} tuvalde yok`);
    return e;
  });
  await act(async () => {
    fireEvent.click(el);
  });
  return el;
};

test("çekmecedeki her blok ekleniyor, tuvalde hatasız çiziliyor ve kaydediliyor", async () => {
  await editoruAc();
  const tipler = Object.keys(blocks);
  for (const t of tipler) blokEkle(t);
  const site = await kayitliSite();
  expect(site.pages[0].nodes.map((n) => n.type)).toEqual(tipler);
  for (const t of tipler) {
    const el = document.querySelector(`[data-puck-component^='${t}-']`);
    expect(el, t).toBeTruthy();
    expect(el?.textContent?.length ?? 0, `${t} boş çizildi`).toBeGreaterThan(0);
  }
  expect(hatalar).toEqual([]);
});

test("seçilen bloğun alanları sağ panelde düzenleniyor", async () => {
  await editoruAc();
  blokEkle("FAQ");
  blokEkle("Contact");
  await sec("FAQ");
  const alan = screen.getAllByLabelText("Section title")[0] as HTMLInputElement;
  expect(alan.value).toBe("Frequently asked");
  fireEvent.change(alan, { target: { value: "Sık sorulanlar" } });
  let site = await kayitliSite();
  expect(site.pages[0].nodes[0].props.title).toBe("Sık sorulanlar");
  expect(document.querySelector("[data-puck-component^='FAQ-']")?.textContent).toContain("Sık sorulanlar");

  // Başka blok seçilince panel onun alanlarını gösteriyor.
  await sec("Contact");
  expect(screen.getAllByLabelText(/^Form submit URL/).length).toBeGreaterThan(0);
  const form = screen.getAllByLabelText(/^Form submit URL/)[0] as HTMLInputElement;
  fireEvent.change(form, { target: { value: "https://formsubmit.co/a@b.co" } });
  site = await kayitliSite();
  expect(site.pages[0].nodes[1].props.formAction).toBe("https://formsubmit.co/a@b.co");
  expect(hatalar).toEqual([]);
});

test("tuvalde başlığa tıklayıp yazmak metni değiştiriyor", async () => {
  await editoruAc();
  blokEkle("FAQ");
  await kayitliSite();
  const yazilabilir = within(document.querySelector("[data-puck-component^='FAQ-']") as HTMLElement)
    .getByText("Frequently asked")
    .closest("[contenteditable]") as HTMLElement;
  expect(yazilabilir).toBeTruthy();
  await act(async () => {
    yazilabilir.focus();
    yazilabilir.textContent = "Merak edilenler";
    fireEvent.input(yazilabilir);
    fireEvent.blur(yazilabilir);
  });
  const site = await kayitliSite();
  expect(site.pages[0].nodes[0].props.title).toBe("Merak edilenler");
});

test("blok kilitlenince alanları salt okunur oluyor", async () => {
  await editoruAc();
  blokEkle("CTA");
  await sec("CTA");
  const kilit = screen.getAllByRole("button", { name: /Lock this block/ })[0];
  fireEvent.click(kilit);
  const site = await kayitliSite();
  expect(site.locked).toContain(site.pages[0].nodes[0].id);
  const alan = screen.getAllByLabelText("Title")[0] as HTMLInputElement;
  expect(alan.readOnly || alan.disabled).toBe(true);
});

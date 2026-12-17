import { afterEach, expect, test, vi } from "vitest";
import { listSites } from "@/lib/storage";
import { act, blokEkle, dugme, editoruAc, fireEvent, kayitliSite, screen, tuvalde, waitFor, within } from "./yardimci";

afterEach(() => vi.restoreAllMocks());

test("tema: hazır tema ve renk değişikliği kaydediliyor, yenilenince kalıyor", async () => {
  const ilk = await editoruAc();
  fireEvent.click(dugme("Theme"));
  const panel = (await screen.findByRole("heading", { name: "Theme" })).closest("aside") as HTMLElement;

  fireEvent.click(within(panel).getByRole("button", { name: "Dark" }));
  let site = await kayitliSite();
  expect(site.tokens.colors.bg).toBe("#0e1116");
  expect(site.tokens.font.heading).toBe("spaceGrotesk");

  // Vurgu rengini elle değiştir.
  fireEvent.change(within(panel).getByLabelText("Accent hex"), { target: { value: "#ff5500" } });
  site = await kayitliSite();
  expect(site.tokens.colors.primary).toBe("#ff5500");
  expect(site.tokens.colors.bg).toBe("#0e1116");

  // Tuval kendi belgesine token'ları basıyor.
  blokEkle("CTA");
  await tuvalde("CTA");
  await waitFor(() => {
    const css = [...document.querySelectorAll("style")].map((s) => s.textContent ?? "").join("\n");
    expect(css).toContain("#ff5500");
  });

  ilk.unmount();
  await editoruAc();
  expect((await kayitliSite()).tokens.colors.primary).toBe("#ff5500");
});

test("site bilgileri: başlık, açıklama ve dil kodu kaydediliyor, başlık 60 karakterde duruyor", async () => {
  await editoruAc();
  fireEvent.click(dugme("Site settings"));
  const panel = (await screen.findByRole("heading", { name: "Site settings" })).closest("aside") as HTMLElement;

  const baslik = within(panel).getByLabelText(/^Site title/) as HTMLInputElement;
  expect(baslik.maxLength).toBe(60);
  fireEvent.change(baslik, { target: { value: "Ayşe Fırın" } });
  fireEvent.change(within(panel).getByLabelText(/^Description/), {
    target: { value: "Taş fırında ekşi mayalı ekmek." },
  });
  fireEvent.change(within(panel).getByLabelText(/^Language code/), { target: { value: "tr" } });

  const site = await kayitliSite();
  expect(site.meta.title).toBe("Ayşe Fırın");
  expect(site.meta.description).toBe("Taş fırında ekşi mayalı ekmek.");
  expect(site.meta.lang).toBe("tr");
  // Siteler listesindeki ad da başlıkla aynı.
  expect(listSites().find((s) => s.id === site.id)?.title).toBe("Ayşe Fırın");
});

test("M11: site adresi kaydediliyor, geçersiz adres için uyarı çıkıyor", async () => {
  await editoruAc();
  fireEvent.click(dugme("Site settings"));
  const panel = (await screen.findByRole("heading", { name: "Site settings" })).closest("aside") as HTMLElement;
  const adres = within(panel).getByLabelText(/^Site address/) as HTMLInputElement;

  fireEvent.change(adres, { target: { value: "ornek.com/blog" } });
  expect(within(panel).getByText(/^Not a valid address/)).toBeTruthy();
  expect(adres.getAttribute("aria-invalid")).toBe("true");

  fireEvent.change(adres, { target: { value: "ornek.com" } });
  expect(within(panel).queryByText(/^Not a valid address/)).toBeNull();
  expect((await kayitliSite()).meta.url).toBe("ornek.com");
});

test("M15: işletme adı boşken telefon ve adres saklanıyor, ad silinince kaybolmuyor", async () => {
  await editoruAc();
  fireEvent.click(dugme("Site settings"));
  const panel = (await screen.findByRole("heading", { name: "Site settings" })).closest("aside") as HTMLElement;
  const kutu = (ad: RegExp) => within(panel).getByLabelText(ad) as HTMLInputElement;

  // Ad boşken yazılan telefon yutulmuyor.
  fireEvent.change(kutu(/^Phone/), { target: { value: "0212 555 00 00" } });
  expect(kutu(/^Phone/).value).toBe("0212 555 00 00");
  expect((await kayitliSite()).meta.business?.phone).toBe("0212 555 00 00");
  expect(within(panel).getByText(/^Add the business name/)).toBeTruthy();

  // Ad yazılıp sonra düzeltmek için silinince telefon ve adres yerinde.
  fireEvent.change(kutu(/^Name/), { target: { value: "Demir" } });
  fireEvent.change(kutu(/^Address/), { target: { value: "Kadıköy" } });
  expect(within(panel).queryByText(/^Add the business name/)).toBeNull();
  fireEvent.change(kutu(/^Name/), { target: { value: "" } });
  const site = await kayitliSite();
  expect(site.meta.business).toMatchObject({ name: "", phone: "0212 555 00 00", address: "Kadıköy" });
  expect(kutu(/^Address/).value).toBe("Kadıköy");

  // Her şey boşalınca kayıt kalkıyor.
  fireEvent.change(kutu(/^Phone/), { target: { value: "" } });
  fireEvent.change(kutu(/^Address/), { target: { value: "" } });
  expect((await kayitliSite()).meta.business).toBeUndefined();
});

test("siteler: yeni site açılıyor, eskisine dönülüyor, sıfırdan başla onay istiyor", async () => {
  await editoruAc();
  blokEkle("FAQ");
  await tuvalde("FAQ");
  const ilkSite = await kayitliSite();

  // Yeni site: boş sayfa, iki kayıt.
  fireEvent.click(dugme("Sites"));
  fireEvent.click(screen.getByRole("menuitem", { name: "+ New site" }));
  await waitFor(() => expect(document.querySelector("[data-puck-component^='FAQ-']")).toBeNull());
  const ikinci = await kayitliSite();
  expect(ikinci.id).not.toBe(ilkSite.id);
  expect(listSites()).toHaveLength(2);

  // Eski siteye dön: blok geri geliyor.
  fireEvent.click(dugme("Sites"));
  const menu = screen.getByRole("menu");
  const eski = within(menu)
    .getAllByRole("menuitem")
    .find((m) => !m.textContent?.startsWith("•") && !m.textContent?.startsWith("+") && !m.textContent?.endsWith("…"));
  expect(eski).toBeTruthy();
  await act(async () => {
    fireEvent.click(eski!);
  });
  await tuvalde("FAQ");
  expect((await kayitliSite()).id).toBe(ilkSite.id);

  // Sıfırdan başla: vazgeçince hiçbir şey olmuyor, onaylayınca bloklar gidiyor.
  const onay = vi.spyOn(window, "confirm").mockReturnValue(false);
  fireEvent.click(dugme("Start over"));
  expect(onay).toHaveBeenCalledTimes(1);
  expect(document.querySelector("[data-puck-component^='FAQ-']")).toBeTruthy();

  onay.mockReturnValue(true);
  await act(async () => {
    fireEvent.click(dugme("Start over"));
  });
  await waitFor(() => expect(document.querySelector("[data-puck-component^='FAQ-']")).toBeNull());
  const sifir = await kayitliSite();
  expect(sifir.id).toBe(ilkSite.id);
  expect(sifir.pages.every((p) => p.nodes.length === 0)).toBe(true);
  expect(sifir.meta.title).toBe("Untitled site");
});

test("tema: yarım yazılmış renk kayda geçmiyor, tuval çökmüyor (M2, M93)", async () => {
  await editoruAc();
  blokEkle("CTA");
  await tuvalde("CTA");
  const once = (await kayitliSite()).tokens.colors.bg;

  fireEvent.click(dugme("Theme"));
  const panel = (await screen.findByRole("heading", { name: "Theme" })).closest("aside") as HTMLElement;
  const kutu = within(panel).getByLabelText("Background hex") as HTMLInputElement;

  for (const bozuk of ["#fffff", "white", "#"]) {
    fireEvent.change(kutu, { target: { value: bozuk } });
    expect(kutu.value).toBe(bozuk);
    expect(within(panel).getByRole("alert").textContent).toContain("#rrggbb");
  }
  // Otomatik kayıt zamanlayıcısı dolsun.
  await act(() => new Promise((r) => setTimeout(r, 700)));
  expect((await kayitliSite()).tokens.colors.bg).toBe(once);
  expect(document.querySelector("[data-puck-component^='CTA-']")).not.toBeNull();

  // Kutudan çıkınca son geçerli değere döner; geçerli değer hemen yazılır.
  fireEvent.blur(kutu);
  expect(kutu.value).toBe(once);
  fireEvent.change(kutu, { target: { value: "#fafafa" } });
  expect(within(panel).queryByRole("alert")).toBeNull();
  expect((await kayitliSite()).tokens.colors.bg).toBe("#fafafa");
});

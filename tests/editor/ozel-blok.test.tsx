import JSZip from "jszip";
import { loadSite } from "@/lib/storage";
import { afterEach, expect, test, vi } from "vitest";
import {
  act,
  blokEkle,
  dugme,
  editoruAc,
  fireEvent,
  indirmeleriYakala,
  kayitliSite,
  screen,
  tuvalde,
  waitFor,
  within, menudenSec } from "./yardimci";

/**
 * Kendi bloğun: panelde yazılıyor, tarayıcıda derlenip tuvalde çiziliyor,
 * alanları sağ panelde düzenleniyor, indirilen projede dosya oluyor ve
 * zip'ten geri geliyor.
 */

afterEach(() => vi.restoreAllMocks());

/** Üst çubuktaki düğme (çekmecede aynı adlı bir grup başlığı da var). */
const panelDugmesi = () =>
  screen.getAllByRole("button", { name: "Your blocks" }).find((b) => !b.closest("[class*='Drawer']") && !b.closest("[class*='Sidebar']"))!;

const panel = () => within(screen.getByRole("complementary", { name: "Your blocks" }));
const kod = () => panel().getByRole("textbox") as HTMLTextAreaElement;

async function kaydet() {
  await act(async () => {
    fireEvent.click(panel().getByRole("button", { name: "Save block" }));
  });
}

test("yeni blok yazılıyor, tuvale ekleniyor, alanı düzenleniyor, yeniden adlandırılıyor", async () => {
  await editoruAc();
  fireEvent.click(panelDugmesi());
  expect(panel().getByText("No blocks of your own yet.")).toBeTruthy();

  // Kurala aykırı kod kaydedilmiyor, satırıyla söyleniyor.
  fireEvent.click(panel().getByRole("button", { name: "+ New block" }));
  fireEvent.change(kod(), { target: { value: `import fs from "node:fs";\n${kod().value}` } });
  await kaydet();
  const hata = await waitFor(() => panel().getByRole("alert"));
  expect(hata.textContent).toContain("line 1");
  expect(hata.textContent).toContain("“node:fs” cannot be imported");
  expect(loadSite()?.custom).toBeUndefined();

  // Sözdizimi hatası da derleyiciden satırıyla geliyor.
  fireEvent.click(panel().getByRole("button", { name: "+ New block" }));
  fireEvent.change(kod(), { target: { value: kod().value.replace("return (", "return ((") } });
  await kaydet();
  await waitFor(() => expect(panel().getByRole("alert").textContent).toMatch(/line \d+/));

  // Başlangıç kodu olduğu gibi kaydediliyor.
  fireEvent.click(panel().getByRole("button", { name: "+ New block" }));
  await kaydet();
  await waitFor(() => expect(panel().getByText(/NoticeBox is saved/)).toBeTruthy(), { timeout: 15000 });
  let site = await kayitliSite();
  expect(site.custom?.map((b) => b.name)).toEqual(["NoticeBox"]);

  // Çekmecede "Your blocks" grubunda; tıklayınca tuvale geliyor.
  await waitFor(() => expect(screen.getByTestId("drawer-item:NoticeBox")).toBeTruthy());
  blokEkle("NoticeBox");
  const blok = await tuvalde("NoticeBox");
  expect(blok.textContent).toContain("Something new");
  expect(blok.querySelector("[data-anim]") ?? blok.querySelector("section")).toBeTruthy();
  site = await kayitliSite();
  const dugum = site.pages[0].nodes[0];
  expect(dugum.type).toBe("NoticeBox");
  // Animasyon alanı kendiliğinden geliyor (kural 4).
  expect(dugum.props.animation).toMatchObject({ type: "none" });

  // Kendi bloğunun Tailwind sınıfları tuval için üretildi.
  const css = [...document.querySelectorAll("style")].map((s) => s.textContent).join("\n");
  expect(css).toContain("--pad-section");

  // Alanı sağ panelde düzenle.
  await act(async () => {
    fireEvent.click(blok);
  });
  const baslik = (await waitFor(() => screen.getAllByLabelText("Title")[0])) as HTMLInputElement;
  expect(baslik.value).toBe("Something new");
  fireEvent.change(baslik, { target: { value: "Kampanya başladı" } });
  site = await kayitliSite();
  expect(site.pages[0].nodes[0].props.title).toBe("Kampanya başladı");
  await waitFor(() => expect(document.querySelector("[data-puck-component^='NoticeBox-']")?.textContent).toContain("Kampanya başladı"));

  // Yeniden adlandır: sayfadaki blok yeni ada taşınıyor, içeriği kalıyor.
  fireEvent.click(panel().getByRole("button", { name: "NoticeBox" }));
  await waitFor(() => expect(kod().value).toContain("export default function NoticeBox"));
  fireEvent.change(kod(), { target: { value: kod().value.replace("function NoticeBox", "function Kampanya") } });
  await kaydet();
  await waitFor(() => expect(panel().getByText(/Kampanya is saved/)).toBeTruthy(), { timeout: 15000 });
  site = await kayitliSite();
  expect(site.custom?.map((b) => b.name)).toEqual(["Kampanya"]);
  expect(site.pages[0].nodes[0]).toMatchObject({ type: "Kampanya", props: { title: "Kampanya başladı" } });
  // Düğüm kimliği eski adla kalıyor ("NoticeBox-…"); tuvalde kimlikle aranıyor.
  await waitFor(() =>
    expect(document.querySelector(`[data-puck-component='${site.pages[0].nodes[0].id}']`)?.textContent).toContain(
      "Kampanya başladı",
    ),
  );
  expect(panel().getByText("used 1×")).toBeTruthy();
});

test("indirilen projede dosya oluyor, zip'ten geri açılırken onay soruluyor", async () => {
  const indirilen = indirmeleriYakala();
  await editoruAc();
  fireEvent.click(panelDugmesi());
  fireEvent.click(panel().getByRole("button", { name: "+ New block" }));
  await kaydet();
  await waitFor(() => expect(screen.getByTestId("drawer-item:NoticeBox")).toBeTruthy(), { timeout: 15000 });
  blokEkle("NoticeBox");
  await tuvalde("NoticeBox");
  const kaynak = (await kayitliSite()).custom![0].source;

  menudenSec("Export", "Next.js project");
  await act(async () => {});
  await waitFor(() => expect(indirilen).toHaveLength(1), { timeout: 15000 });
  const zip = await JSZip.loadAsync(await indirilen[0].blob.arrayBuffer());
  expect(await zip.file("blocks/Custom/NoticeBox.tsx")!.async("string")).toBe(kaynak);
  expect(await zip.file("blocks/index.ts")!.async("string")).toMatch(/import NoticeBox from "\.\/Custom\/NoticeBox";/);
  expect(JSON.parse(await zip.file("content/site.json")!.async("string")).custom).toBeUndefined();

  // Temiz tarayıcı. İlk denemede onay verilmiyor: site açılmıyor.
  localStorage.clear();
  const zipDosyasi = new File([await indirilen[0].blob.arrayBuffer()], indirilen[0].ad, { type: "application/zip" });
  const onay = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  const girdi = () => document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
  await act(async () => {
    fireEvent.change(girdi(), { target: { files: [zipDosyasi] } });
  });
  await waitFor(() => expect(onay).toHaveBeenCalledTimes(1));
  expect(onay.mock.calls[0][0]).toContain("NoticeBox");
  // M19: onay kodun nerede çalışacağını söylüyor.
  expect(onay.mock.calls[0][0]).toMatch(/other saved sites/);
  expect(onay.mock.calls[0][0]).toMatch(/npm run build/);
  await act(() => new Promise((r) => setTimeout(r, 1200)));
  expect(loadSite()?.custom).toBeUndefined();

  await act(async () => {
    fireEvent.change(girdi(), { target: { files: [zipDosyasi] } });
  });
  await waitFor(() => expect(onay).toHaveBeenCalledTimes(2));
  const acilan = await kayitliSite();
  expect(acilan.custom).toEqual([{ name: "NoticeBox", source: kaynak }]);
  expect((await tuvalde("NoticeBox")).textContent).toContain("Something new");
});

test("derlenemeyen kendi bloğu sayfada kalıyor, tuvalde uyarı çıkıyor", async () => {
  await editoruAc();
  // Elle bozulmuş bir JSON: blok kaydı var ama kodu çalışmıyor.
  const site = await (async () => {
    blokEkle("CTA");
    return kayitliSite();
  })();
  const bozuk = {
    ...site,
    custom: [
      {
        name: "Patlak",
        source: `import { Reveal } from "@/lib/Reveal";
export const fields = { title: { type: "color" } };
export default function Patlak({ title }: { title: string }) {
  return <section><Reveal>{title}</Reveal></section>;
}
`,
      },
    ],
    pages: [{ ...site.pages[0], nodes: [...site.pages[0].nodes, { id: "patlak-1", type: "Patlak", props: { title: "x" } }] }],
  };
  vi.spyOn(window, "confirm").mockReturnValue(true);
  await act(async () => {
    const girdi = document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
    fireEvent.change(girdi, { target: { files: [new File([JSON.stringify(bozuk)], "s.json", { type: "application/json" })] } });
  });
  await waitFor(() => expect(screen.getByText("1 of your blocks have errors")).toBeTruthy(), { timeout: 15000 });
  await waitFor(() =>
    expect(document.querySelector("[data-puck-component='patlak-1']")?.textContent).toContain("Patlak has an error"),
  );
  // İçerik kaybolmadı.
  expect((await kayitliSite()).pages[0].nodes.some((n) => n.id === "patlak-1")).toBe(true);
  // Çekmecede yok: eklenemez.
  expect(screen.queryByTestId("drawer-item:Patlak")).toBeNull();
});

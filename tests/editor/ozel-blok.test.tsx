import JSZip from "jszip";
import { loadSite } from "@/lib/storage";
import { afterEach, expect, test, vi } from "vitest";
import {
  act,
  addBlock,
  button,
  openEditor,
  fireEvent,
  captureDownloads,
  savedSite,
  screen,
  onCanvas,
  waitFor,
  within, selectFromMenu } from "./yardimci";

/**
 * Kendi bloğun: panelde yazılıyor, tarayıcıda derlenip tuvalde çiziliyor,
 * alanları sağ panelde düzenleniyor, indirilen projede dosya oluyor ve
 * zip'ten geri geliyor.
 */

afterEach(() => vi.restoreAllMocks());

/** Üst çubuktaki düğme (çekmecede aynı adlı bir grup başlığı da var). */
const panelButton = () =>
  screen.getAllByRole("button", { name: "Your blocks" }).find((b) => !b.closest("[class*='Drawer']") && !b.closest("[class*='Sidebar']"))!;

const panel = () => within(screen.getByRole("complementary", { name: "Your blocks" }));
const code = () => panel().getByRole("textbox") as HTMLTextAreaElement;

async function save() {
  await act(async () => {
    fireEvent.click(panel().getByRole("button", { name: "Save block" }));
  });
}

test("yeni blok yazılıyor, tuvale ekleniyor, alanı düzenleniyor, yeniden adlandırılıyor", async () => {
  await openEditor();
  fireEvent.click(panelButton());
  expect(panel().getByText("No blocks of your own yet.")).toBeTruthy();

  // Kurala aykırı kod kaydedilmiyor, satırıyla söyleniyor.
  fireEvent.click(panel().getByRole("button", { name: "+ New block" }));
  fireEvent.change(code(), { target: { value: `import fs from "node:fs";\n${code().value}` } });
  await save();
  const error = await waitFor(() => panel().getByRole("alert"));
  expect(error.textContent).toContain("line 1");
  expect(error.textContent).toContain("“node:fs” cannot be imported");
  expect(loadSite()?.custom).toBeUndefined();

  // Sözdizimi hatası da derleyiciden satırıyla geliyor.
  fireEvent.click(panel().getByRole("button", { name: "+ New block" }));
  fireEvent.change(code(), { target: { value: code().value.replace("return (", "return ((") } });
  await save();
  await waitFor(() => expect(panel().getByRole("alert").textContent).toMatch(/line \d+/));

  // Başlangıç kodu olduğu gibi kaydediliyor.
  fireEvent.click(panel().getByRole("button", { name: "+ New block" }));
  await save();
  await waitFor(() => expect(panel().getByText(/NoticeBox is saved/)).toBeTruthy(), { timeout: 15000 });
  let site = await savedSite();
  expect(site.custom?.map((b) => b.name)).toEqual(["NoticeBox"]);

  // Çekmecede "Your blocks" grubunda; tıklayınca tuvale geliyor.
  await waitFor(() => expect(screen.getByTestId("drawer-item:NoticeBox")).toBeTruthy());
  addBlock("NoticeBox");
  const block = await onCanvas("NoticeBox");
  expect(block.textContent).toContain("Something new");
  expect(block.querySelector("[data-anim]") ?? block.querySelector("section")).toBeTruthy();
  site = await savedSite();
  const node = site.pages[0].nodes[0];
  expect(node.type).toBe("NoticeBox");
  // Animasyon alanı kendiliğinden geliyor (kural 4).
  expect(node.props.animation).toMatchObject({ type: "none" });

  // Kendi bloğunun Tailwind sınıfları tuval için üretildi.
  const css = [...document.querySelectorAll("style")].map((s) => s.textContent).join("\n");
  expect(css).toContain("--pad-section");

  // Alanı sağ panelde düzenle.
  await act(async () => {
    fireEvent.click(block);
  });
  const title = (await waitFor(() => screen.getAllByLabelText("Title")[0])) as HTMLInputElement;
  expect(title.value).toBe("Something new");
  fireEvent.change(title, { target: { value: "Kampanya başladı" } });
  site = await savedSite();
  expect(site.pages[0].nodes[0].props.title).toBe("Kampanya başladı");
  await waitFor(() => expect(document.querySelector("[data-puck-component^='NoticeBox-']")?.textContent).toContain("Kampanya başladı"));

  // Yeniden adlandır: sayfadaki blok yeni ada taşınıyor, içeriği kalıyor.
  fireEvent.click(panel().getByRole("button", { name: "NoticeBox" }));
  await waitFor(() => expect(code().value).toContain("export default function NoticeBox"));
  fireEvent.change(code(), { target: { value: code().value.replace("function NoticeBox", "function Kampanya") } });
  await save();
  await waitFor(() => expect(panel().getByText(/Kampanya is saved/)).toBeTruthy(), { timeout: 15000 });
  site = await savedSite();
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
  const downloaded = captureDownloads();
  await openEditor();
  fireEvent.click(panelButton());
  fireEvent.click(panel().getByRole("button", { name: "+ New block" }));
  await save();
  await waitFor(() => expect(screen.getByTestId("drawer-item:NoticeBox")).toBeTruthy(), { timeout: 15000 });
  addBlock("NoticeBox");
  await onCanvas("NoticeBox");
  const sourceText = (await savedSite()).custom![0].source;

  selectFromMenu("Export", "Next.js project");
  await act(async () => {});
  await waitFor(() => expect(downloaded).toHaveLength(1), { timeout: 15000 });
  const zip = await JSZip.loadAsync(await downloaded[0].blob.arrayBuffer());
  expect(await zip.file("blocks/Custom/NoticeBox.tsx")!.async("string")).toBe(sourceText);
  expect(await zip.file("blocks/index.ts")!.async("string")).toMatch(/import NoticeBox from "\.\/Custom\/NoticeBox";/);
  expect(JSON.parse(await zip.file("content/site.json")!.async("string")).custom).toBeUndefined();

  // Temiz tarayıcı. İlk denemede onay verilmiyor: site açılmıyor.
  localStorage.clear();
  const zipFile = new File([await downloaded[0].blob.arrayBuffer()], downloaded[0].name, { type: "application/zip" });
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  const input = () => document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
  await act(async () => {
    fireEvent.change(input(), { target: { files: [zipFile] } });
  });
  await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
  expect(confirm.mock.calls[0][0]).toContain("NoticeBox");
  // M19: onay kodun nerede çalışacağını söylüyor.
  expect(confirm.mock.calls[0][0]).toMatch(/other saved sites/);
  expect(confirm.mock.calls[0][0]).toMatch(/npm run build/);
  await act(() => new Promise((r) => setTimeout(r, 1200)));
  expect(loadSite()?.custom).toBeUndefined();

  await act(async () => {
    fireEvent.change(input(), { target: { files: [zipFile] } });
  });
  await waitFor(() => expect(confirm).toHaveBeenCalledTimes(2));
  const opened = await savedSite();
  expect(opened.custom).toEqual([{ name: "NoticeBox", source: sourceText }]);
  expect((await onCanvas("NoticeBox")).textContent).toContain("Something new");
});

test("derlenemeyen kendi bloğu sayfada kalıyor, tuvalde uyarı çıkıyor", async () => {
  await openEditor();
  // Elle bozulmuş bir JSON: blok kaydı var ama kodu çalışmıyor.
  const site = await (async () => {
    addBlock("CTA");
    return savedSite();
  })();
  const corrupt = {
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
    const input = document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File([JSON.stringify(corrupt)], "s.json", { type: "application/json" })] } });
  });
  await waitFor(() => expect(screen.getByText("1 of your blocks have errors")).toBeTruthy(), { timeout: 15000 });
  await waitFor(() =>
    expect(document.querySelector("[data-puck-component='patlak-1']")?.textContent).toContain("Patlak has an error"),
  );
  // İçerik kaybolmadı.
  expect((await savedSite()).pages[0].nodes.some((n) => n.id === "patlak-1")).toBe(true);
  // Çekmecede yok: eklenemez.
  expect(screen.queryByTestId("drawer-item:Patlak")).toBeNull();
});

import { renderHook } from "@testing-library/react";
import JSZip from "jszip";
import { useRef } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { DEMOLAR, type NoticeState } from "@/app/edit/edit-utils";
import { useDownloads } from "@/app/edit/hooks/useDownloads";
import { REF_ONEK, dizeleriDonustur, gorselDepola } from "@/lib/image-store";
import { ZIP_SINIRI } from "@/lib/import-core";
import { parseSite } from "@/lib/schema";
import type { Site } from "@/lib/types";
import { act, dugme, editoruAc, fireEvent, indirmeleriYakala, kayitliSite, screen, waitFor, within } from "./yardimci";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="2"><rect width="4" height="2"/></svg>';
const SVG_DATA = `data:image/svg+xml;base64,${btoa(SVG)}`;

function demo(id = "d"): Site {
  return { ...parseSite(DEMOLAR.kepenk), id };
}

/** useDownloads'u verilen siteyle çalıştırır; bildirimleri toplar. */
function indirmeKancasi(site: Site) {
  const bildirimler: (NoticeState | null)[] = [];
  const setNotice = vi.fn((n: unknown) => {
    bildirimler.push(typeof n === "function" ? (n as (o: null) => NoticeState | null)(null) : (n as NoticeState | null));
  });
  const { result } = renderHook(() => {
    const ref = useRef<Site | null>(site);
    return useDownloads(ref, "en", setNotice);
  });
  return { result, bildirimler };
}

test("M45: indirme bağlantısı belgeye ekleniyor, adres hemen iptal edilmiyor", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:test");
  const iptal = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  let belgedeydi = false;
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    belgedeydi = document.body.contains(this);
  });
  const { result } = indirmeKancasi(demo());
  act(() => result.current.downloadJson());
  expect(belgedeydi).toBe(true);
  // Tıklamadan sonra bağlantı belgeden kalkıyor, adres bir süre geçerli.
  expect(document.querySelector("a[download]")).toBeNull();
  expect(iptal).not.toHaveBeenCalled();
  vi.advanceTimersByTime(60_000);
  expect(iptal).toHaveBeenCalledWith("blob:test");
});

test("M65: şemadan geçmeyen site proje olarak indirilmiyor, nedeni söyleniyor", async () => {
  const indirilen = indirmeleriYakala();
  const bozuk = { ...demo(), meta: { ...demo().meta, title: 42 } } as unknown as Site;
  const { result, bildirimler } = indirmeKancasi(bozuk);
  await act(() => result.current.downloadProject());
  expect(indirilen).toHaveLength(0);
  expect(bildirimler.at(-1)).toMatchObject({ kind: "error", title: "This site has invalid data, so the project was not built" });
  expect(bildirimler.at(-1)?.detail).toMatch(/meta\.title/);
});

test("M65: indirilen proje şemanın çıktısını taşıyor (uzun başlık kesilmiş)", async () => {
  const indirilen = indirmeleriYakala();
  const site = demo();
  site.pages[0].nodes = site.pages[0].nodes.map((n) =>
    n.type === "FAQ" ? { ...n, props: { ...n.props, title: "x".repeat(5000) } } : n,
  );
  const uzunMeta = { ...site, meta: { ...site.meta, title: "B".repeat(500) } };
  const { result } = indirmeKancasi(uzunMeta);
  await act(() => result.current.downloadProject());
  expect(indirilen).toHaveLength(1);
  const zip = await JSZip.loadAsync(await indirilen[0].blob.arrayBuffer());
  const json = JSON.parse(await zip.file("content/site.json")!.async("string"));
  expect(json.meta.title.length).toBeLessThan(500);
});

test("M75: JSON indirmesi çözülmemiş görselde uyarıyor ama yine de iniyor", async () => {
  const indirilen = indirmeleriYakala();
  const site = dizeleriDonustur(demo(), (s) => (s === "/demo/kepenk.svg" ? "kiln-img:yokboyle" : s));
  const { result, bildirimler } = indirmeKancasi(site);
  act(() => result.current.downloadJson());
  expect(indirilen).toHaveLength(1);
  expect(bildirimler.at(-1)).toMatchObject({ kind: "error", title: "1 images could not be loaded" });
  expect(bildirimler.at(-1)?.detail).toMatch(/JSON/);
});

test("M75: ana sayfa ilk sırada değilse onu aşan 'Yukarı' kapalı", async () => {
  const site = demo("s");
  const sayfa = (slug: string, title: string) => ({ ...site.pages[0], slug, title, nodes: [] });
  const sira = [sayfa("hakkimizda", "Hakkımızda"), site.pages[0], sayfa("iletisim", "İletişim")];
  localStorage.setItem("kiln:schema", "2");
  localStorage.setItem("kiln:sites", JSON.stringify({ s: { ...site, pages: sira } }));
  localStorage.setItem("kiln:current", "s");
  await editoruAc();
  fireEvent.click(dugme("Pages"));
  const panel = within(screen.getByRole("heading", { name: "Pages" }).closest("aside") as HTMLElement);
  const yukari = panel.getAllByRole("button", { name: "Move up" }) as HTMLButtonElement[];
  const asagi = panel.getAllByRole("button", { name: "Move down" }) as HTMLButtonElement[];
  // Sıra: Hakkımızda, Ana sayfa, İletişim. Ana sayfanın düğmesi yok; diğer
  // ikisi ana sayfanın yerine geçemiyor (Hakkımızda aşağı, İletişim yukarı).
  expect(yukari.map((b) => b.disabled)).toEqual([true, true]);
  expect(asagi.map((b) => b.disabled)).toEqual([true, true]);
});

test("M66: kurtarma JSON'undaki görsel başvuruları içe aktarınca hemen görünüyor", async () => {
  await editoruAc();
  const anahtar = await gorselDepola(SVG_DATA);
  expect(anahtar).toBeTruthy();
  const ref = `${REF_ONEK}${anahtar}`;
  const site = dizeleriDonustur(demo("kurtarma"), (s) => (s === "/demo/kepenk.svg" ? ref : s));
  const girdi = document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
  await act(async () => {
    fireEvent.change(girdi, {
      target: { files: [new File([JSON.stringify(site)], "kurtarma.json", { type: "application/json" })] },
    });
  });
  await waitFor(() => {
    const kaynaklar = [...document.querySelectorAll("[data-puck-component] img")].map((i) => i.getAttribute("src") ?? "");
    expect(kaynaklar.some((s) => s.startsWith("data:image/svg+xml"))).toBe(true);
    expect(kaynaklar.some((s) => s.startsWith("kiln-img:"))).toBe(false);
  });
});

test("M55: çok büyük zip açılmadan reddediliyor", async () => {
  await editoruAc();
  const dosya = new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04])], "dev.zip", { type: "application/zip" });
  Object.defineProperty(dosya, "size", { value: ZIP_SINIRI.boyut + 1 });
  await act(async () => {
    fireEvent.change(document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement, {
      target: { files: [dosya] },
    });
  });
  await screen.findByText(/too large to open in the browser/);
});

test("M55: zip'te sitede geçmeyen görseller açılmıyor", async () => {
  await editoruAc();
  const site = dizeleriDonustur(demo("z"), (s) => (s === "/demo/kepenk.svg" ? "/images/kullanilan.svg" : s));
  const zip = new JSZip();
  zip.file("content/site.json", JSON.stringify(site));
  zip.file("public/images/kullanilan.svg", SVG);
  zip.file("public/images/artik.svg", SVG);
  const dosya = new File([await zip.generateAsync({ type: "arraybuffer" })], "proje.zip", { type: "application/zip" });
  await act(async () => {
    fireEvent.change(document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement, {
      target: { files: [dosya] },
    });
  });
  await screen.findByText(/· 1 images restored from the zip/);
  await waitFor(() => {
    const kaynaklar = [...document.querySelectorAll("[data-puck-component] img")].map((i) => i.getAttribute("src") ?? "");
    expect(kaynaklar.some((s) => s.startsWith("data:image/svg+xml"))).toBe(true);
  });
  expect(JSON.stringify(await kayitliSite())).not.toContain("artik");
});

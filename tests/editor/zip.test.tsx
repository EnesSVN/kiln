import JSZip from "jszip";
import { afterEach, expect, test, vi } from "vitest";
import { act, blokEkle, dugme, editoruAc, fireEvent, indirmeleriYakala, kayitliSite, screen, tuvalde, waitFor, within } from "./yardimci";

afterEach(() => vi.restoreAllMocks());

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="2"><rect width="4" height="2"/></svg>';
const panel = () => within(screen.getByRole("heading", { name: "Pages" }).closest("aside") as HTMLElement);

async function siteKur() {
  await editoruAc();
  blokEkle("HeaderMinimal");
  blokEkle("HeroSplit");
  blokEkle("BlogList");
  blokEkle("Contact");
  // Görsel yükle.
  const hero = await tuvalde("HeroSplit");
  await act(async () => {
    fireEvent.click(hero);
  });
  await act(async () => {
    fireEvent.change(document.querySelector("input[type=file][accept='image/*']") as HTMLInputElement, {
      target: { files: [new File([SVG], "logo.svg", { type: "image/svg+xml" })] },
    });
  });
  await waitFor(() => {
    const i = document.querySelector("[data-puck-component^='HeroSplit-'] img");
    if (!i?.getAttribute("src")?.startsWith("data:")) throw new Error("görsel yüklenmedi");
  });
  // Alt metni dosya adından dolmuyor (M12); boşken proje indirilmiyor.
  fireEvent.change(screen.getAllByLabelText("Alt text (required)")[0], { target: { value: "Logo" } });
  // Puck alan değişikliğini kısa bir gecikmeyle iletiyor; sayfa eklemeden önce kayda geçsin.
  expect((await kayitliSite()).pages[0].nodes[1].props.image).toMatchObject({ alt: "Logo" });
  // Bir sayfa ve bir yazı.
  fireEvent.click(dugme("Pages"));
  fireEvent.click(panel().getByRole("button", { name: "Add page" }));
  fireEvent.change(panel().getByLabelText(/^Page title/), { target: { value: "Hakkımızda" } });
  fireEvent.click(panel().getByRole("button", { name: "Add" }));
  fireEvent.click(panel().getByRole("button", { name: "Add page" }));
  fireEvent.change(panel().getByLabelText(/^Page title/), { target: { value: "İlk yazı" } });
  fireEvent.click(panel().getByLabelText(/^Blog post/));
  fireEvent.change(panel().getByLabelText(/^Publication date/), { target: { value: "2026-12-01" } });
  fireEvent.click(panel().getByRole("button", { name: "Add" }));
  fireEvent.click(panel().getByRole("button", { name: "Close" }));
  return kayitliSite();
}

test("proje zip'i indiriliyor, editörde geri açılıyor", async () => {
  const indirilen = indirmeleriYakala();
  const site = await siteKur();

  await act(async () => {
    fireEvent.click(dugme("Download project"));
  });
  await waitFor(() => expect(indirilen).toHaveLength(1));
  const zip = await JSZip.loadAsync(await indirilen[0].blob.arrayBuffer());
  const adlar = Object.keys(zip.files);
  expect(indirilen[0].ad).toMatch(/\.zip$/);
  for (const f of [
    "package.json",
    "content/site.json",
    "app/page.tsx",
    "app/[slug]/page.tsx",
    "app/sitemap.ts",
    "blocks/Blog/BlogList.tsx",
    "blocks/Blog/PostHeader.tsx",
    "blocks/Contact/Contact.tsx",
    "README.md",
  ]) {
    expect(adlar, f).toContain(f);
  }
  // Görsel gerçek dosya olarak gidiyor, içerikte base64 yok.
  expect(adlar.some((a) => /^public\/images\/.+\.svg$/.test(a))).toBe(true);
  const icerik = await zip.file("content/site.json")!.async("string");
  expect(icerik).not.toContain("data:image");
  expect(icerik).not.toContain("kiln-img:");
  expect(JSON.parse(icerik).pages.map((p: { slug: string }) => p.slug)).toEqual(["", "hakkimizda", "ilk-yazi"]);
  // Puck'a ait hiçbir şey çıktıda yok.
  for (const a of adlar.filter((x) => x.startsWith("blocks/") && !zip.files[x].dir)) {
    expect(await zip.file(a)!.async("string"), a).not.toMatch(/@puckeditor/);
  }

  // JSON indirme.
  fireEvent.click(dugme("Download JSON"));
  await waitFor(() => expect(indirilen).toHaveLength(2));
  const json = JSON.parse(await indirilen[1].blob.text());
  expect(json.id).toBe(site.id);

  // Temiz bir tarayıcıda zip'i aç: sayfalar, yazı ve görsel geri geliyor.
  localStorage.clear();
  const zipDosyasi = new File([await indirilen[0].blob.arrayBuffer()], indirilen[0].ad, { type: "application/zip" });
  const acik = document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
  await act(async () => {
    fireEvent.change(acik, { target: { files: [zipDosyasi] } });
  });
  await waitFor(() => expect(screen.getByText(/images restored from the zip/)).toBeTruthy());
  const acilan = await kayitliSite();
  expect(acilan.pages.map((p) => p.slug)).toEqual(["", "hakkimizda", "ilk-yazi"]);
  expect(acilan.pages[2].post).toEqual({ date: "2026-12-01" });
  const img = await waitFor(() => {
    const i = document.querySelector("[data-puck-component^='HeroSplit-'] img") as HTMLImageElement | null;
    if (!i?.getAttribute("src")?.startsWith("data:image/svg+xml")) throw new Error("görsel geri gelmedi");
    return i;
  });
  expect(img.alt).toBe("Logo");
});

test("Astro seçilince Astro projesi iniyor, seçim hatırlanıyor, zip editörde açılıyor", async () => {
  const indirilen = indirmeleriYakala();
  await siteKur();

  const tur = screen.getByRole("combobox", { name: "Project type" }) as HTMLSelectElement;
  expect(tur.value).toBe("next");
  fireEvent.change(tur, { target: { value: "astro" } });
  expect(localStorage.getItem("kiln:proje-turu")).toBe("astro");

  await act(async () => {
    fireEvent.click(dugme("Download project"));
  });
  await waitFor(() => expect(indirilen).toHaveLength(1));
  expect(indirilen[0].ad).toMatch(/-astro\.zip$/);
  const zip = await JSZip.loadAsync(await indirilen[0].blob.arrayBuffer());
  const adlar = Object.keys(zip.files);
  for (const f of [
    "astro.config.mjs",
    "src/pages/index.astro",
    "src/pages/[slug].astro",
    "src/pages/sitemap.xml.ts",
    "src/layouts/Layout.astro",
    "blocks/Blog/BlogList.tsx",
    "content/site.json",
  ]) {
    expect(adlar, f).toContain(f);
  }
  expect(adlar.some((a) => a.startsWith("app/"))).toBe(false);
  expect(adlar.some((a) => /^public\/images\/.+\.svg$/.test(a))).toBe(true);
  const pkg = JSON.parse(await zip.file("package.json")!.async("string"));
  expect(pkg.dependencies.astro).toBeTruthy();
  expect(pkg.dependencies.next).toBeUndefined();

  // Aynı içerik düzeni: Astro zip'i de editörde geri açılıyor.
  const zipDosyasi = new File([await indirilen[0].blob.arrayBuffer()], indirilen[0].ad, { type: "application/zip" });
  await act(async () => {
    fireEvent.change(document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement, {
      target: { files: [zipDosyasi] },
    });
  });
  await waitFor(() => expect(screen.getByText(/images restored from the zip/)).toBeTruthy());
  expect((await kayitliSite()).pages.map((p) => p.slug)).toEqual(["", "hakkimizda", "ilk-yazi"]);
});

test("eski tek sayfalık page.json açılıyor, bozuk dosya açık bir hata veriyor", async () => {
  await editoruAc();
  const eski = {
    id: "eski-site",
    version: 1,
    meta: { title: "Eski site", description: "", lang: "tr" },
    tokens: (await kayitliSiteYoksa()).tokens,
    nodes: [{ id: "faq-1", type: "FAQ", props: { title: "Eski SSS", items: [] } }],
  };
  const girdi = document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
  await act(async () => {
    fireEvent.change(girdi, {
      target: { files: [new File([JSON.stringify(eski)], "page.json", { type: "application/json" })] },
    });
  });
  const site = await kayitliSite();
  expect(site.version).toBe(2);
  expect(site.pages).toHaveLength(1);
  expect(site.pages[0].nodes[0].props.title).toBe("Eski SSS");
  await waitFor(() => expect(document.querySelector("[data-puck-component='faq-1']")?.textContent).toContain("Eski SSS"));

  await act(async () => {
    const yeni = document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
    fireEvent.change(yeni, { target: { files: [new File(["{bozuk"], "x.json", { type: "application/json" })] } });
  });
  await waitFor(() => expect(screen.getByText("Could not open the file")).toBeTruthy());
  // Açık site bozulmadı.
  expect((await kayitliSite()).pages[0].nodes[0].props.title).toBe("Eski SSS");
});

/** Varsayılan tema: yeni bir sitenin kaydından. */
async function kayitliSiteYoksa() {
  blokEkle("CTA");
  return kayitliSite();
}

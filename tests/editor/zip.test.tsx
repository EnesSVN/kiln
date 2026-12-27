import JSZip from "jszip";
import { afterEach, expect, test, vi } from "vitest";
import { act, addBlock, button, openEditor, fireEvent, captureDownloads, savedSite, screen, onCanvas, waitFor, within, selectFromMenu } from "./helpers";

afterEach(() => vi.restoreAllMocks());

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="2"><rect width="4" height="2"/></svg>';
const panel = () => within(screen.getByRole("heading", { name: "Pages" }).closest("aside") as HTMLElement);

async function setupSite() {
  await openEditor();
  addBlock("HeaderMinimal");
  addBlock("HeroSplit");
  addBlock("BlogList");
  addBlock("Contact");
  // Upload an image.
  const hero = await onCanvas("HeroSplit");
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
    if (!i?.getAttribute("src")?.startsWith("data:")) throw new Error("the image did not load");
  });
  // The alt text is not filled from the file name (M12); while it is empty the project does not download.
  fireEvent.change(screen.getAllByLabelText("Alt text (required)")[0], { target: { value: "Logo" } });
  // Puck passes a field change on after a short delay; let it be saved before adding a page.
  expect((await savedSite()).pages[0].nodes[1].props.image).toMatchObject({ alt: "Logo" });
  // One page and one post.
  fireEvent.click(button("Pages"));
  fireEvent.click(panel().getByRole("button", { name: "Add page" }));
  fireEvent.change(panel().getByLabelText(/^Page title/), { target: { value: "Hakkımızda" } });
  fireEvent.click(panel().getByRole("button", { name: "Add" }));
  fireEvent.click(panel().getByRole("button", { name: "Add page" }));
  fireEvent.change(panel().getByLabelText(/^Page title/), { target: { value: "İlk yazı" } });
  fireEvent.click(panel().getByLabelText(/^Blog post/));
  fireEvent.change(panel().getByLabelText(/^Publication date/), { target: { value: "2026-12-01" } });
  fireEvent.click(panel().getByRole("button", { name: "Add" }));
  fireEvent.click(panel().getByRole("button", { name: "Close" }));
  return savedSite();
}

test("the project zip downloads and opens back in the editor", async () => {
  const downloaded = captureDownloads();
  const site = await setupSite();

  selectFromMenu("Export", "Next.js project");
  await act(async () => {});
  await waitFor(() => expect(downloaded).toHaveLength(1), { timeout: 15000 });
  const zip = await JSZip.loadAsync(await downloaded[0].blob.arrayBuffer());
  const names = Object.keys(zip.files);
  expect(downloaded[0].name).toMatch(/\.zip$/);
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
    expect(names, f).toContain(f);
  }
  // The image goes as a real file; there is no base64 in the content.
  expect(names.some((a) => /^public\/images\/.+\.svg$/.test(a))).toBe(true);
  const content = await zip.file("content/site.json")!.async("string");
  expect(content).not.toContain("data:image");
  expect(content).not.toContain("kiln-img:");
  // The post is a file of its own in the blog's collection.
  expect(JSON.parse(content).pages.map((p: { slug: string }) => p.slug)).toEqual(["", "hakkimizda"]);
  expect(JSON.parse(content).collections).toEqual([{ name: "blog", label: "Blog", kind: "posts", fields: [] }]);
  const post = JSON.parse(await zip.file("content/collections/blog/ilk-yazi.json")!.async("string"));
  expect(post).toMatchObject({ title: "İlk yazı", post: { date: "2026-12-01" } });
  // Nothing belonging to Puck is in the output.
  for (const a of names.filter((x) => x.startsWith("blocks/") && !zip.files[x].dir)) {
    expect(await zip.file(a)!.async("string"), a).not.toMatch(/@puckeditor/);
  }

  // JSON indirme.
  selectFromMenu("Export", "Download JSON");
  await waitFor(() => expect(downloaded).toHaveLength(2), { timeout: 15000 });
  const json = JSON.parse(await downloaded[1].blob.text());
  expect(json.id).toBe(site.id);

  // Open the zip in a clean browser: the pages, the post and the image come back.
  localStorage.clear();
  const zipFile = new File([await downloaded[0].blob.arrayBuffer()], downloaded[0].name, { type: "application/zip" });
  const open = document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
  await act(async () => {
    fireEvent.change(open, { target: { files: [zipFile] } });
  });
  await waitFor(() => expect(screen.getByText(/images? restored from the zip/)).toBeTruthy());
  const opened = await savedSite();
  expect(opened.pages.map((p) => p.slug)).toEqual(["", "hakkimizda", "ilk-yazi"]);
  expect(opened.pages[2].post).toEqual({ date: "2026-12-01" });
  const img = await waitFor(() => {
    const i = document.querySelector("[data-puck-component^='HeroSplit-'] img") as HTMLImageElement | null;
    if (!i?.getAttribute("src")?.startsWith("data:image/svg+xml")) throw new Error("the image did not come back");
    return i;
  });
  expect(img.alt).toBe("Logo");

  // content/site.json alone has no posts: the notice says they are in the zip.
  localStorage.clear();
  await act(async () => {
    fireEvent.change(document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement, {
      target: { files: [new File([content], "site.json", { type: "application/json" })] },
    });
  });
  await waitFor(() => expect(screen.getByText(/The blog posts did not come with this file/)).toBeTruthy());
  expect((await savedSite()).pages.map((p) => p.slug)).toEqual(["", "hakkimizda"]);
});

test("choosing Astro downloads an Astro project, the choice is remembered, the zip opens in the editor", async () => {
  const downloaded = captureDownloads();
  await setupSite();

  expect(localStorage.getItem("kiln:proje-turu")).toBeNull();
  selectFromMenu("Export", "Astro project");
  await act(async () => {});
  expect(localStorage.getItem("kiln:proje-turu")).toBe("astro");
  await waitFor(() => expect(downloaded).toHaveLength(1), { timeout: 15000 });
  expect(downloaded[0].name).toMatch(/-astro\.zip$/);
  const zip = await JSZip.loadAsync(await downloaded[0].blob.arrayBuffer());
  const names = Object.keys(zip.files);
  for (const f of [
    "astro.config.mjs",
    "src/pages/index.astro",
    "src/pages/[slug].astro",
    "src/pages/sitemap.xml.ts",
    "src/layouts/Layout.astro",
    "blocks/Blog/BlogList.tsx",
    "content/site.json",
  ]) {
    expect(names, f).toContain(f);
  }
  expect(names.some((a) => a.startsWith("app/"))).toBe(false);
  expect(names.some((a) => /^public\/images\/.+\.svg$/.test(a))).toBe(true);
  const pkg = JSON.parse(await zip.file("package.json")!.async("string"));
  expect(pkg.dependencies.astro).toBeTruthy();
  expect(pkg.dependencies.next).toBeUndefined();

  // The same content layout: the Astro zip opens back in the editor too.
  const zipFile = new File([await downloaded[0].blob.arrayBuffer()], downloaded[0].name, { type: "application/zip" });
  await act(async () => {
    fireEvent.change(document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement, {
      target: { files: [zipFile] },
    });
  });
  await waitFor(() => expect(screen.getByText(/images? restored from the zip/)).toBeTruthy());
  expect((await savedSite()).pages.map((p) => p.slug)).toEqual(["", "hakkimizda", "ilk-yazi"]);
});

test("an old one-page page.json opens; a broken file gives a clear error", async () => {
  await openEditor();
  const old = {
    id: "eski-site",
    version: 1,
    meta: { title: "Eski site", description: "", lang: "tr" },
    tokens: (await noSavedSite()).tokens,
    nodes: [{ id: "faq-1", type: "FAQ", props: { title: "Eski SSS", items: [] } }],
  };
  const input = document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
  await act(async () => {
    fireEvent.change(input, {
      target: { files: [new File([JSON.stringify(old)], "page.json", { type: "application/json" })] },
    });
  });
  const site = await savedSite();
  expect(site.version).toBe(4);
  expect(site.pages).toHaveLength(1);
  expect(site.pages[0].nodes[0].props.title).toBe("Eski SSS");
  await waitFor(() => expect(document.querySelector("[data-puck-component='faq-1']")?.textContent).toContain("Eski SSS"));

  await act(async () => {
    const updated = document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
    fireEvent.change(updated, { target: { files: [new File(["{bozuk"], "x.json", { type: "application/json" })] } });
  });
  await waitFor(() => expect(screen.getByText("Could not open the file")).toBeTruthy());
  // The open site was not broken.
  expect((await savedSite()).pages[0].nodes[0].props.title).toBe("Eski SSS");
});

/** The default theme: from a new site's record. */
async function noSavedSite() {
  addBlock("CTA");
  return savedSite();
}

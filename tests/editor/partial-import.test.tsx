import JSZip from "jszip";
import { afterEach, expect, test, vi } from "vitest";
import { buildProjectFiles } from "@/lib/export-core.mjs";
import * as bundle from "@/generated/files";
import { parseSite } from "@/lib/schema";
import { act, captureDownloads, fireEvent, openEditor, savedSite, screen, selectFromMenu, waitFor } from "./helpers";
import demo from "@/data/demos/kepenk.json";

afterEach(() => vi.restoreAllMocks());

/** A downloaded project with a block type from elsewhere and hand edits. */
async function editedZip(): Promise<File> {
  const site = parseSite(structuredClone(demo));
  site.pages[0].nodes.push({ id: "unknown-1", type: "PriceTable", props: { title: "Plans" } });
  const { files, assets } = buildProjectFiles(site, bundle);
  const zip = new JSZip();
  for (const [path, text] of Object.entries(files)) zip.file(path, text as string);
  for (const [path, base64] of Object.entries(assets)) zip.file(path, base64 as string, { base64: true });
  zip.file("app/api/hello/route.ts", "export const GET = () => new Response();");
  zip.file("README.md", "rewritten by hand");
  return new File([await zip.generateAsync({ type: "arraybuffer" })], "site.zip", { type: "application/zip" });
}

test("a zip with an unknown block and hand edits opens, says what is left out, and downloads again", async () => {
  const downloaded = captureDownloads();
  await openEditor();
  const input = document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
  const file = await editedZip();
  await act(async () => {
    fireEvent.change(input, { target: { files: [file] } });
  });

  const box = await waitFor(() => {
    const e = document.querySelector("[data-puck-component='unknown-1']");
    if (!e) throw new Error("the block is not on the canvas");
    return e;
  });
  expect(box.textContent).toContain("PriceTable: this editor has no block of this type.");
  const notice = await screen.findByText(/Loaded:/);
  const text = notice.parentElement!.textContent!;
  expect(text).toContain("this editor has no such block types: PriceTable");
  expect(text).toContain("(keep the zip if you changed them): README.md");
  expect(text).toContain("Your own files, which the editor does not keep (keep the zip): app/api/hello/route.ts");
  const last = (await savedSite()).pages[0].nodes.at(-1);
  expect(last).toEqual({ id: "unknown-1", type: "PriceTable", props: { title: "Plans" } });

  selectFromMenu("Export", "Next.js project");
  await waitFor(() => expect(downloaded).toHaveLength(1), { timeout: 15000 });
  expect(await screen.findByText("Downloaded, but some blocks are not on the site")).toBeTruthy();
  const zip = await JSZip.loadAsync(await downloaded[0].blob.arrayBuffer());
  expect(await zip.file("content/site.json")!.async("string")).toContain("PriceTable");
});

test("a zip from an older editor version lists its differing files as such, not as hand edits", async () => {
  const site = parseSite(structuredClone(demo));
  const { files, assets } = buildProjectFiles(site, bundle);
  const zip = new JSZip();
  for (const [path, text] of Object.entries(files)) zip.file(path, text as string);
  for (const [path, base64] of Object.entries(assets)) zip.file(path, base64 as string, { base64: true });
  // What 1.0.0 wrote: a version 2 record and its own README.
  const record = JSON.parse(files["content/site.json"] as string);
  zip.file("content/site.json", JSON.stringify({ ...record, version: 2 }, null, 2));
  zip.file("README.md", "written by the older version");
  const file = new File([await zip.generateAsync({ type: "arraybuffer" })], "site.zip", { type: "application/zip" });

  await openEditor();
  const input = document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
  await act(async () => {
    fireEvent.change(input, { target: { files: [file] } });
  });
  const notice = await screen.findByText(/Loaded:/);
  const text = notice.parentElement!.textContent!;
  expect(text).toContain("Written by an older editor version");
  expect(text).toContain("README.md");
  expect(text).not.toContain("by a hand edit or a newer editor version");
});

test("a zip with a hand-named entry and a broken entry file says so, and keeps the rest", async () => {
  const site = parseSite(structuredClone(demo));
  site.collections = [
    {
      name: "ekip",
      label: "Ekip",
      fields: [{ key: "title", label: "Ad", type: "text" }],
      entries: [{ slug: "ayse", data: { title: "Ayşe" } }],
    },
  ];
  const { files, assets } = buildProjectFiles(site, bundle);
  const zip = new JSZip();
  for (const [path, text] of Object.entries(files)) zip.file(path, text as string);
  for (const [path, base64] of Object.entries(assets)) zip.file(path, base64 as string, { base64: true });
  zip.file("content/collections/ekip/Yeni Üye.json", '{ "title": "Yeni" }');
  zip.file("content/collections/ekip/bozuk.json", '{ "title": "x", }');
  const file = new File([await zip.generateAsync({ type: "arraybuffer" })], "site.zip", { type: "application/zip" });

  await openEditor();
  const input = document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
  await act(async () => {
    fireEvent.change(input, { target: { files: [file] } });
  });
  const notice = await screen.findByText(/Loaded:/);
  const text = notice.parentElement!.textContent!;
  expect(text).toContain("as invalid JSON or too large (keep the zip, fix them and import again): ekip/bozuk.json");
  expect(text).toContain("ekip/Yeni Üye.json → yeni-uye");
  expect(text).not.toContain("Your own files");
  const saved = await savedSite();
  expect((saved.collections?.[0].entries ?? []).map((e) => e.slug)).toEqual(["ayse", "yeni-uye"]);
});

test("a download's site.json on its own says its collections' entries are only in the zip", async () => {
  const site = parseSite(structuredClone(demo));
  site.collections = [{ name: "ekip", label: "Ekip", fields: [{ key: "title", label: "Ad", type: "text" }], entries: [{ slug: "ayse", data: { title: "Ayşe" } }] }];
  const { files } = buildProjectFiles(site, bundle);
  const file = new File([files["content/site.json"] as string], "site.json", { type: "application/json" });
  await openEditor();
  const input = document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
  await act(async () => {
    fireEvent.change(input, { target: { files: [file] } });
  });
  const notice = await screen.findByText(/Loaded:/);
  expect(notice.parentElement!.textContent).toContain("kept only in the project zip; import the zip to keep them: ekip");
});

test("an entry file too large for an entry is named, not read", async () => {
  const site = parseSite(structuredClone(demo));
  site.collections = [{ name: "ekip", label: "Ekip", fields: [{ key: "title", label: "Ad", type: "text" }], entries: [] }];
  const { files, assets } = buildProjectFiles(site, bundle);
  const zip = new JSZip();
  for (const [path, text] of Object.entries(files)) zip.file(path, text as string);
  for (const [path, base64] of Object.entries(assets)) zip.file(path, base64 as string, { base64: true });
  zip.file("content/collections/ekip/buyuk.json", JSON.stringify({ title: "x".repeat(1100 * 1024) }));
  const file = new File([await zip.generateAsync({ type: "arraybuffer" })], "site.zip", { type: "application/zip" });
  await openEditor();
  const input = document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
  await act(async () => {
    fireEvent.change(input, { target: { files: [file] } });
  });
  const notice = await screen.findByText(/Loaded:/);
  const text = notice.parentElement!.textContent!;
  expect(text).toContain("too large (keep the zip, fix them and import again): ekip/buyuk.json");
  expect(text).not.toContain("Your own files");
});

test("entry files of a collection site.json does not list are named on a line of their own", async () => {
  const site = parseSite(structuredClone(demo));
  const { files, assets } = buildProjectFiles(site, bundle);
  const zip = new JSZip();
  for (const [path, text] of Object.entries(files)) zip.file(path, text as string);
  for (const [path, base64] of Object.entries(assets)) zip.file(path, base64 as string, { base64: true });
  zip.file("content/collections/team/anna.json", JSON.stringify({ title: "Anna" }));
  const file = new File([await zip.generateAsync({ type: "arraybuffer" })], "site.zip", { type: "application/zip" });
  await openEditor();
  const input = document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
  await act(async () => {
    fireEvent.change(input, { target: { files: [file] } });
  });
  const notice = await screen.findByText(/Loaded:/);
  const text = notice.parentElement!.textContent!;
  expect(text).toContain("does not list were left out (keep the zip): team");
  expect(text).not.toContain("Your own files");
});

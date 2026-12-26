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

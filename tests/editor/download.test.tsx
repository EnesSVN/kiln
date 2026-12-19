import { renderHook } from "@testing-library/react";
import JSZip from "jszip";
import { useRef } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { DEMOS, type NoticeState } from "@/app/edit/edit-utils";
import { useDownloads } from "@/app/edit/hooks/useDownloads";
import { REF_PREFIX, mapStrings, storeImage } from "@/lib/image-store";
import { ZIP_LIMIT } from "@/lib/import-core";
import { parseSite } from "@/lib/schema";
import type { Site } from "@/lib/types";
import { act, button, openEditor, fireEvent, captureDownloads, savedSite, screen, waitFor, within } from "./helpers";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="2"><rect width="4" height="2"/></svg>';
const SVG_DATA = `data:image/svg+xml;base64,${btoa(SVG)}`;

function demo(id = "d"): Site {
  return { ...parseSite(DEMOS.kepenk), id };
}

/** Runs useDownloads with the given site; collects the notices. */
function renderDownloadsHook(site: Site) {
  const notices: (NoticeState | null)[] = [];
  const setNotice = vi.fn((n: unknown) => {
    notices.push(typeof n === "function" ? (n as (o: null) => NoticeState | null)(null) : (n as NoticeState | null));
  });
  const { result } = renderHook(() => {
    const ref = useRef<Site | null>(site);
    return useDownloads(ref, "en", setNotice);
  });
  return { result, notices };
}

test("M45: the download link is added to the document and the address is not revoked right away", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:test");
  const cancelled = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  let wasInDocument = false;
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    wasInDocument = document.body.contains(this);
  });
  const { result } = renderDownloadsHook(demo());
  act(() => result.current.downloadJson());
  expect(wasInDocument).toBe(true);
  // After the click the link leaves the document; the address stays valid for a while.
  expect(document.querySelector("a[download]")).toBeNull();
  expect(cancelled).not.toHaveBeenCalled();
  vi.advanceTimersByTime(60_000);
  expect(cancelled).toHaveBeenCalledWith("blob:test");
});

test("M65: a site that does not pass the schema is not downloaded as a project, and the reason is given", async () => {
  const downloaded = captureDownloads();
  const corrupt = { ...demo(), meta: { ...demo().meta, title: 42 } } as unknown as Site;
  const { result, notices } = renderDownloadsHook(corrupt);
  await act(() => result.current.downloadProject());
  expect(downloaded).toHaveLength(0);
  expect(notices.at(-1)).toMatchObject({ kind: "error", title: "This site has invalid data, so the project was not built" });
  expect(notices.at(-1)?.detail).toMatch(/meta\.title/);
});

test("M65: the downloaded project carries the schema's output (long title trimmed)", async () => {
  const downloaded = captureDownloads();
  const site = demo();
  site.pages[0].nodes = site.pages[0].nodes.map((n) =>
    n.type === "FAQ" ? { ...n, props: { ...n.props, title: "x".repeat(5000) } } : n,
  );
  const longMeta = { ...site, meta: { ...site.meta, title: "B".repeat(500) } };
  const { result } = renderDownloadsHook(longMeta);
  await act(() => result.current.downloadProject());
  expect(downloaded).toHaveLength(1);
  const zip = await JSZip.loadAsync(await downloaded[0].blob.arrayBuffer());
  const json = JSON.parse(await zip.file("content/site.json")!.async("string"));
  expect(json.meta.title.length).toBeLessThan(500);
});

test("M75: the JSON download warns about an unresolved image but still downloads", async () => {
  const downloaded = captureDownloads();
  const site = mapStrings(demo(), (s) => (s === "/demo/kepenk.jpg" ? "kiln-img:yokboyle" : s));
  const { result, notices } = renderDownloadsHook(site);
  act(() => result.current.downloadJson());
  expect(downloaded).toHaveLength(1);
  expect(notices.at(-1)).toMatchObject({ kind: "error", title: "1 images could not be loaded" });
  expect(notices.at(-1)?.detail).toMatch(/JSON/);
});

test("M75: if the home page is not first, 'Up' past it is disabled", async () => {
  const site = demo("s");
  const page = (slug: string, title: string) => ({ ...site.pages[0], slug, title, nodes: [] });
  const order = [page("hakkimizda", "Hakkımızda"), site.pages[0], page("iletisim", "İletişim")];
  localStorage.setItem("kiln:schema", "2");
  localStorage.setItem("kiln:sites", JSON.stringify({ s: { ...site, pages: order } }));
  localStorage.setItem("kiln:current", "s");
  await openEditor();
  fireEvent.click(button("Pages"));
  const panel = within(screen.getByRole("heading", { name: "Pages" }).closest("aside") as HTMLElement);
  const upButtons = panel.getAllByRole("button", { name: "Move up" }) as HTMLButtonElement[];
  const downButtons = panel.getAllByRole("button", { name: "Move down" }) as HTMLButtonElement[];
  // Order: About, Home, Contact. The home page has no buttons; the other two
  // cannot take the home page's place (About down, Contact up).
  expect(upButtons.map((b) => b.disabled)).toEqual([true, true]);
  expect(downButtons.map((b) => b.disabled)).toEqual([true, true]);
});

test("M66: image references in a recovery JSON show right away after import", async () => {
  await openEditor();
  const key = await storeImage(SVG_DATA);
  expect(key).toBeTruthy();
  const ref = `${REF_PREFIX}${key}`;
  const site = mapStrings(demo("kurtarma"), (s) => (s === "/demo/kepenk.jpg" ? ref : s));
  const input = document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
  await act(async () => {
    fireEvent.change(input, {
      target: { files: [new File([JSON.stringify(site)], "kurtarma.json", { type: "application/json" })] },
    });
  });
  await waitFor(() => {
    const sources = [...document.querySelectorAll("[data-puck-component] img")].map((i) => i.getAttribute("src") ?? "");
    expect(sources.some((s) => s.startsWith("data:image/svg+xml"))).toBe(true);
    expect(sources.some((s) => s.startsWith("kiln-img:"))).toBe(false);
  });
});

test("M55: a very large zip is rejected before unpacking", async () => {
  await openEditor();
  const file = new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04])], "dev.zip", { type: "application/zip" });
  Object.defineProperty(file, "size", { value: ZIP_LIMIT.size + 1 });
  await act(async () => {
    fireEvent.change(document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement, {
      target: { files: [file] },
    });
  });
  await screen.findByText(/too large to open in the browser/);
});

test("M55: images in the zip that the site does not use are not unpacked", async () => {
  await openEditor();
  const site = mapStrings(demo("z"), (s) => (s === "/demo/kepenk.jpg" ? "/images/kullanilan.svg" : s));
  const zip = new JSZip();
  zip.file("content/site.json", JSON.stringify(site));
  zip.file("public/images/kullanilan.svg", SVG);
  zip.file("public/images/artik.svg", SVG);
  const file = new File([await zip.generateAsync({ type: "arraybuffer" })], "proje.zip", { type: "application/zip" });
  await act(async () => {
    fireEvent.change(document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement, {
      target: { files: [file] },
    });
  });
  await screen.findByText(/· 1 images restored from the zip/);
  await waitFor(() => {
    const sources = [...document.querySelectorAll("[data-puck-component] img")].map((i) => i.getAttribute("src") ?? "");
    expect(sources.some((s) => s.startsWith("data:image/svg+xml"))).toBe(true);
  });
  expect(JSON.stringify(await savedSite())).not.toContain("artik");
});

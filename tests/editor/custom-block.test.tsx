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
  within, selectFromMenu } from "./helpers";

/**
 * Custom block: written in the panel, compiled in the browser and drawn
 * on the canvas, its fields edited in the right panel, becomes a file in
 * the downloaded project and comes back from the zip.
 */

afterEach(() => vi.restoreAllMocks());

/** The button in the top bar (the drawer also has a group heading with the same name). */
const panelButton = () =>
  screen.getAllByRole("button", { name: "Your blocks" }).find((b) => !b.closest("[class*='Drawer']") && !b.closest("[class*='Sidebar']"))!;

const panel = () => within(screen.getByRole("complementary", { name: "Your blocks" }));
const code = () => panel().getByRole("textbox") as HTMLTextAreaElement;

async function save() {
  await act(async () => {
    fireEvent.click(panel().getByRole("button", { name: "Save block" }));
  });
}

test("a new block is written, added to the canvas, its field edited, and renamed", async () => {
  await openEditor();
  fireEvent.click(panelButton());
  expect(panel().getByText("No blocks of your own yet.")).toBeTruthy();

  // Code that breaks a rule is not saved, and the line is named.
  fireEvent.click(panel().getByRole("button", { name: "+ New block" }));
  fireEvent.change(code(), { target: { value: `import fs from "node:fs";\n${code().value}` } });
  await save();
  const error = await waitFor(() => panel().getByRole("alert"));
  expect(error.textContent).toContain("line 1");
  expect(error.textContent).toContain("“node:fs” cannot be imported");
  expect(loadSite()?.custom).toBeUndefined();

  // A syntax error also comes from the compiler with its line.
  fireEvent.click(panel().getByRole("button", { name: "+ New block" }));
  fireEvent.change(code(), { target: { value: code().value.replace("return (", "return ((") } });
  await save();
  await waitFor(() => expect(panel().getByRole("alert").textContent).toMatch(/line \d+/));

  // The starting code is saved as it is.
  fireEvent.click(panel().getByRole("button", { name: "+ New block" }));
  await save();
  await waitFor(() => expect(panel().getByText(/NoticeBox is saved/)).toBeTruthy(), { timeout: 15000 });
  let site = await savedSite();
  expect(site.custom?.map((b) => b.name)).toEqual(["NoticeBox"]);

  // In the drawer under the "Your blocks" group; clicking it brings it onto the canvas.
  await waitFor(() => expect(screen.getByTestId("drawer-item:NoticeBox")).toBeTruthy());
  addBlock("NoticeBox");
  const block = await onCanvas("NoticeBox");
  expect(block.textContent).toContain("Something new");
  expect(block.querySelector("[data-anim]") ?? block.querySelector("section")).toBeTruthy();
  site = await savedSite();
  const node = site.pages[0].nodes[0];
  expect(node.type).toBe("NoticeBox");
  // The animation field comes by itself (rule 4).
  expect(node.props.animation).toMatchObject({ type: "none" });

  // The custom block's Tailwind classes were produced for the canvas.
  const css = [...document.querySelectorAll("style")].map((s) => s.textContent).join("\n");
  expect(css).toContain("--pad-section");

  // Edit the field in the right panel.
  await act(async () => {
    fireEvent.click(block);
  });
  const title = (await waitFor(() => screen.getAllByLabelText("Title")[0])) as HTMLInputElement;
  expect(title.value).toBe("Something new");
  fireEvent.change(title, { target: { value: "Kampanya başladı" } });
  site = await savedSite();
  expect(site.pages[0].nodes[0].props.title).toBe("Kampanya başladı");
  await waitFor(() => expect(document.querySelector("[data-puck-component^='NoticeBox-']")?.textContent).toContain("Kampanya başladı"));

  // Rename: the block on the page moves to the new name, its content stays.
  fireEvent.click(panel().getByRole("button", { name: "NoticeBox" }));
  await waitFor(() => expect(code().value).toContain("export default function NoticeBox"));
  fireEvent.change(code(), { target: { value: code().value.replace("function NoticeBox", "function Kampanya") } });
  await save();
  await waitFor(() => expect(panel().getByText(/Kampanya is saved/)).toBeTruthy(), { timeout: 15000 });
  site = await savedSite();
  expect(site.custom?.map((b) => b.name)).toEqual(["Kampanya"]);
  expect(site.pages[0].nodes[0]).toMatchObject({ type: "Kampanya", props: { title: "Kampanya başladı" } });
  // The node id keeps the old name ("NoticeBox-…"); on the canvas it is looked up by id.
  await waitFor(() =>
    expect(document.querySelector(`[data-puck-component='${site.pages[0].nodes[0].id}']`)?.textContent).toContain(
      "Kampanya başladı",
    ),
  );
  expect(panel().getByText("used 1×")).toBeTruthy();
});

test("it becomes a file in the downloaded project; confirmation is asked when reopening from the zip", async () => {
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

  // A clean browser. No confirmation on the first try: the site does not open.
  localStorage.clear();
  const zipFile = new File([await downloaded[0].blob.arrayBuffer()], downloaded[0].name, { type: "application/zip" });
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  const input = () => document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
  await act(async () => {
    fireEvent.change(input(), { target: { files: [zipFile] } });
  });
  await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
  expect(confirm.mock.calls[0][0]).toContain("NoticeBox");
  // M19: the confirmation says where the code will run.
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

test("a custom block that fails to compile stays on the page, and the canvas shows a warning", async () => {
  await openEditor();
  // A JSON broken by hand: the block record exists but its code does not work.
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
  // No content was lost.
  expect((await savedSite()).pages[0].nodes.some((n) => n.id === "patlak-1")).toBe(true);
  // Not in the drawer: it cannot be added.
  expect(screen.queryByTestId("drawer-item:Patlak")).toBeNull();
});

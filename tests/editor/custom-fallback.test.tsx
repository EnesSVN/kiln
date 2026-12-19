import { afterEach, expect, test, vi } from "vitest";
import { act, addBlock, openEditor, fireEvent, savedSite, screen, onCanvas, waitFor } from "./helpers";

// M20: if compiling the custom blocks fails unexpectedly, the editor does
// not stay at "Loading"; the canvas is set up and the blocks show as broken
// blocks.
vi.mock("@/lib/custom-block", async (original) => ({
  ...(await original<typeof import("@/lib/custom-block")>()),
  compileCustomBlocks: vi.fn().mockRejectedValue(new Error("beklenmeyen")),
}));

afterEach(() => vi.restoreAllMocks());

test("M20: when compiling fails the canvas still opens and the custom block stays as a placeholder", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  await openEditor();
  addBlock("CTA");
  const site = await savedSite();
  const updated = {
    ...site,
    custom: [{ name: "Kutu", source: "export default function Kutu() { return null; }\n" }],
    pages: [{ ...site.pages[0], nodes: [...site.pages[0].nodes, { id: "kutu-1", type: "Kutu", props: {} }] }],
  };
  vi.spyOn(window, "confirm").mockReturnValue(true);
  await act(async () => {
    const input = document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File([JSON.stringify(updated)], "s.json", { type: "application/json" })] } });
  });
  await waitFor(() => expect(screen.getByText("1 of your blocks have errors")).toBeTruthy(), { timeout: 15000 });
  expect(screen.queryByText("Loading editor…")).toBeNull();
  await onCanvas("CTA");
  await waitFor(() => expect(document.querySelector("[data-puck-component='kutu-1']")).toBeTruthy());
  expect((await savedSite()).pages[0].nodes.some((n) => n.id === "kutu-1")).toBe(true);
});

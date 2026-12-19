import { expect, test, vi } from "vitest";
import { THUMBNAILS } from "@/generated/thumbnails.mjs";
import { openEditor, screen } from "./helpers";

/*
 * M52: for blocks without a thumbnail the drawer still requested the
 * image: it got a 404 on every open and hid the image, and the row
 * alignment shifted. A block with an image shows its image, one without
 * shows a placeholder of the same size.
 *
 * Every block has an image now; to test the no-image case, one is removed
 * from the list.
 */
vi.mock("@/generated/thumbnails.mjs", async (original) => {
  const { THUMBNAILS } = await original<typeof import("@/generated/thumbnails.mjs")>();
  return { THUMBNAILS: THUMBNAILS.filter((b: string) => b !== "Stats") };
});
test("M52: çekmece yalnızca var olan küçük resimleri istiyor", async () => {
  await openEditor();
  const withThumb = THUMBNAILS[0];
  const withoutThumb = ["Stats", "Steps", "Team", "Pricing", "Video"].find((b) => !THUMBNAILS.includes(b));
  expect(withThumb).toBeTruthy();
  expect(withoutThumb).toBeTruthy();

  const withThumbItem = screen.getByTestId(`drawer-item:${withThumb}`);
  expect(withThumbItem.querySelector("img")?.getAttribute("src")).toBe(`/thumbs/${withThumb}.webp`);

  const withoutThumbItem = screen.getByTestId(`drawer-item:${withoutThumb}`);
  expect(withoutThumbItem.querySelector("img")).toBeNull();
  expect(withoutThumbItem.querySelector("[data-no-thumbnail]")).not.toBeNull();

  // No drawer item requests an image that is not in the list.
  for (const img of document.querySelectorAll<HTMLImageElement>("[data-testid^='drawer-item:'] img")) {
    const name = /\/thumbs\/(.+)\.webp$/.exec(img.getAttribute("src") ?? "")?.[1];
    expect(THUMBNAILS).toContain(name);
  }
});

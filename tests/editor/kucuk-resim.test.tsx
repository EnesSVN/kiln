import { expect, test, vi } from "vitest";
import { THUMBNAILS } from "@/generated/kucuk-resimler.mjs";
import { openEditor, screen } from "./yardimci";

/*
 * M52: küçük resmi olmayan bloklar için çekmece resmi istemiyordu da
 * istiyordu: her açılışta 404 alıp resmi gizliyor, satır hizası kayıyordu.
 * Resmi olan blok resmini, olmayan aynı boyda yer tutucuyu gösterir.
 *
 * Artık bütün blokların resmi var; resmi olmayan durumu sınamak için
 * listeden biri çıkarılıyor.
 */
vi.mock("@/generated/kucuk-resimler.mjs", async (original) => {
  const { THUMBNAILS } = await original<typeof import("@/generated/kucuk-resimler.mjs")>();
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

  // Hiçbir çekmece öğesi listede olmayan bir resmi istemiyor.
  for (const img of document.querySelectorAll<HTMLImageElement>("[data-testid^='drawer-item:'] img")) {
    const name = /\/thumbs\/(.+)\.webp$/.exec(img.getAttribute("src") ?? "")?.[1];
    expect(THUMBNAILS).toContain(name);
  }
});

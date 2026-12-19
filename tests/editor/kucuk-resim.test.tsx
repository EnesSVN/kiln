import { expect, test, vi } from "vitest";
import { KUCUK_RESIMLER } from "@/generated/kucuk-resimler.mjs";
import { editoruAc, screen } from "./yardimci";

/*
 * M52: küçük resmi olmayan bloklar için çekmece resmi istemiyordu da
 * istiyordu: her açılışta 404 alıp resmi gizliyor, satır hizası kayıyordu.
 * Resmi olan blok resmini, olmayan aynı boyda yer tutucuyu gösterir.
 *
 * Artık bütün blokların resmi var; resmi olmayan durumu sınamak için
 * listeden biri çıkarılıyor.
 */
vi.mock("@/generated/kucuk-resimler.mjs", async (asil) => {
  const { KUCUK_RESIMLER } = await asil<typeof import("@/generated/kucuk-resimler.mjs")>();
  return { KUCUK_RESIMLER: KUCUK_RESIMLER.filter((b: string) => b !== "Stats") };
});
test("M52: çekmece yalnızca var olan küçük resimleri istiyor", async () => {
  await editoruAc();
  const resimli = KUCUK_RESIMLER[0];
  const resimsiz = ["Stats", "Steps", "Team", "Pricing", "Video"].find((b) => !KUCUK_RESIMLER.includes(b));
  expect(resimli).toBeTruthy();
  expect(resimsiz).toBeTruthy();

  const resimliOge = screen.getByTestId(`drawer-item:${resimli}`);
  expect(resimliOge.querySelector("img")?.getAttribute("src")).toBe(`/thumbs/${resimli}.webp`);

  const resimsizOge = screen.getByTestId(`drawer-item:${resimsiz}`);
  expect(resimsizOge.querySelector("img")).toBeNull();
  expect(resimsizOge.querySelector("[data-kucuk-resim-yok]")).not.toBeNull();

  // Hiçbir çekmece öğesi listede olmayan bir resmi istemiyor.
  for (const img of document.querySelectorAll<HTMLImageElement>("[data-testid^='drawer-item:'] img")) {
    const ad = /\/thumbs\/(.+)\.webp$/.exec(img.getAttribute("src") ?? "")?.[1];
    expect(KUCUK_RESIMLER).toContain(ad);
  }
});

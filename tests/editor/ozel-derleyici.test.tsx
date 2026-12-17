import { afterEach, expect, test, vi } from "vitest";

// M20: Derleyici yüklenemezse (ağ kesik) kendi bloğunun derlemesi bir hata
// sonucu dönüyor; reddedilen söz önbellekte kalıp her denemeyi düşürmüyor.
vi.mock("typescript", () => {
  throw new Error("ağ kesik");
});

afterEach(() => vi.restoreAllMocks());

const KAYNAK = `import { Reveal } from "@/lib/Reveal";
export default function Kutu({ title }: { title: string }) {
  return <section><Reveal>{title}</Reveal></section>;
}
`;

test("M20: derleyici yüklenemeyince sonuç hata, söz reddedilmiyor ve önbellekte kalmıyor", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const { ozelBlokDerle, ozelBloklariDerle } = await import("@/lib/ozel-blok");
  const ilk = ozelBlokDerle(KAYNAK, ["CTA"]);
  const sonuc = await ilk;
  expect(sonuc.ok).toBe(false);
  if (!sonuc.ok) expect(sonuc.hatalar[0]).toMatchObject({ kod: "yuklenemedi" });
  // Aynı kaynak yeniden derleniyor, eski başarısız sonuç geri verilmiyor.
  expect(ozelBlokDerle(KAYNAK, ["CTA"])).not.toBe(ilk);

  const toplu = await ozelBloklariDerle([{ name: "Kutu", source: KAYNAK }], ["CTA"]);
  expect(toplu.derlenen).toEqual([]);
  expect(toplu.hatali.map((h) => h.ad)).toEqual(["Kutu"]);
});

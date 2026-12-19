import { afterEach, expect, test, vi } from "vitest";

// M20: Derleyici yüklenemezse (ağ kesik) kendi bloğunun derlemesi bir hata
// sonucu dönüyor; reddedilen söz önbellekte kalıp her denemeyi düşürmüyor.
vi.mock("typescript", () => {
  throw new Error("ağ kesik");
});

afterEach(() => vi.restoreAllMocks());

const SOURCE = `import { Reveal } from "@/lib/Reveal";
export default function Kutu({ title }: { title: string }) {
  return <section><Reveal>{title}</Reveal></section>;
}
`;

test("M20: derleyici yüklenemeyince sonuç hata, söz reddedilmiyor ve önbellekte kalmıyor", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const { compileCustomBlock, compileCustomBlocks } = await import("@/lib/custom-block");
  const first = compileCustomBlock(SOURCE, ["CTA"]);
  const result = await first;
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.errors[0]).toMatchObject({ code: "loadFailed" });
  // Aynı kaynak yeniden derleniyor, eski başarısız sonuç geri verilmiyor.
  expect(compileCustomBlock(SOURCE, ["CTA"])).not.toBe(first);

  const batch = await compileCustomBlocks([{ name: "Kutu", source: SOURCE }], ["CTA"]);
  expect(batch.compiled).toEqual([]);
  expect(batch.failed.map((h) => h.name)).toEqual(["Kutu"]);
});

import { afterEach, expect, test, vi } from "vitest";

// M20: if the compiler cannot load (network down), compiling a custom block
// returns an error result; a rejected promise does not stay in the cache
// and fail every later try.
vi.mock("typescript", () => {
  throw new Error("network down");
});

afterEach(() => vi.restoreAllMocks());

const SOURCE = `import { Reveal } from "@/lib/Reveal";
export default function Kutu({ title }: { title: string }) {
  return <section><Reveal>{title}</Reveal></section>;
}
`;

test("M20: when the compiler cannot load the result is an error, the promise is not rejected and does not stay in the cache", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const { compileCustomBlock, compileCustomBlocks } = await import("@/lib/custom-block");
  const first = compileCustomBlock(SOURCE, ["CTA"]);
  const result = await first;
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.errors[0]).toMatchObject({ code: "loadFailed" });
  // The same source is compiled again; the old failed result is not returned.
  expect(compileCustomBlock(SOURCE, ["CTA"])).not.toBe(first);

  const batch = await compileCustomBlocks([{ name: "Kutu", source: SOURCE }], ["CTA"]);
  expect(batch.compiled).toEqual([]);
  expect(batch.failed.map((h) => h.name)).toEqual(["Kutu"]);
});

import { afterEach, expect, test, vi } from "vitest";
import { act, blokEkle, editoruAc, fireEvent, kayitliSite, screen, tuvalde, waitFor } from "./yardimci";

// M20: Kendi bloklarının derlemesi beklenmedik biçimde düşerse editör
// "Yükleniyor"da kalmıyor; tuval kuruluyor, bloklar hatalı blok gibi duruyor.
vi.mock("@/lib/ozel-blok", async (asil) => ({
  ...(await asil<typeof import("@/lib/ozel-blok")>()),
  ozelBloklariDerle: vi.fn().mockRejectedValue(new Error("beklenmeyen")),
}));

afterEach(() => vi.restoreAllMocks());

test("M20: derleme düşünce tuval yine açılıyor, kendi bloğu yer tutucuyla kalıyor", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  await editoruAc();
  blokEkle("CTA");
  const site = await kayitliSite();
  const yeni = {
    ...site,
    custom: [{ name: "Kutu", source: "export default function Kutu() { return null; }\n" }],
    pages: [{ ...site.pages[0], nodes: [...site.pages[0].nodes, { id: "kutu-1", type: "Kutu", props: {} }] }],
  };
  vi.spyOn(window, "confirm").mockReturnValue(true);
  await act(async () => {
    const girdi = document.querySelector("input[type=file][accept*='zip']") as HTMLInputElement;
    fireEvent.change(girdi, { target: { files: [new File([JSON.stringify(yeni)], "s.json", { type: "application/json" })] } });
  });
  await waitFor(() => expect(screen.getByText("1 of your blocks have errors")).toBeTruthy(), { timeout: 15000 });
  expect(screen.queryByText("Loading editor…")).toBeNull();
  await tuvalde("CTA");
  await waitFor(() => expect(document.querySelector("[data-puck-component='kutu-1']")).toBeTruthy());
  expect((await kayitliSite()).pages[0].nodes.some((n) => n.id === "kutu-1")).toBe(true);
});

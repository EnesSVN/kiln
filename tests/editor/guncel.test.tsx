import { expect, test } from "vitest";
import { DEMOLAR } from "@/app/edit/edit-utils";
import { parseSite } from "@/lib/schema";
import { saveSite } from "@/lib/storage";
import type { Site } from "@/lib/types";
import { blokEkle, editoruAc, fireEvent, screen, tuvalde, waitFor, within } from "./yardimci";

// M7: tuvaldeki düzenlemeler, yeniden yükleme olmadan uyarılara yansıyor.
test("M7: ölü bağlantı uyarısı tuvaldeki değişikliği izliyor", async () => {
  await editoruAc();
  blokEkle("CTA");
  await tuvalde("CTA");
  // CTA'nın düğmesi #contact'a gidiyor; sayfada öyle bir bölüm yok.
  await waitFor(() => expect(screen.getByText("1 link goes nowhere")).toBeTruthy());

  blokEkle("Contact");
  await tuvalde("Contact");
  await waitFor(() => expect(screen.queryByText("1 link goes nowhere")).toBeNull());
});

test("M7: kendi bloğunun kullanım sayısı tuvale eklenince güncelleniyor", async () => {
  const site: Site = {
    ...parseSite(DEMOLAR.kepenk),
    id: "sayac-site",
    custom: [
      {
        name: "Selam",
        source: `import { Reveal } from "@/lib/Reveal";
export const fields = { title: { type: "text" } };
export default function Selam({ title }: { title: string }) {
  return <section><Reveal>{title}</Reveal></section>;
}
`,
      },
    ],
    pages: [{ slug: "", title: "Home", nodes: [] }],
  };
  saveSite(site);
  await editoruAc();
  await waitFor(() => expect(screen.getByTestId("drawer-item:Selam")).toBeTruthy(), { timeout: 15000 });
  fireEvent.click(
    screen
      .getAllByRole("button", { name: "Your blocks" })
      .find((b) => !b.closest("[class*='Drawer']") && !b.closest("[class*='Sidebar']"))!,
  );
  const panel = within(screen.getByRole("complementary", { name: "Your blocks" }));
  expect(panel.getByText("not on any page")).toBeTruthy();

  blokEkle("Selam");
  await tuvalde("Selam");
  await waitFor(() => expect(panel.getByText("used 1×")).toBeTruthy());
});

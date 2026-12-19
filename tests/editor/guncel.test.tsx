import { expect, test } from "vitest";
import { DEMOLAR } from "@/app/edit/edit-utils";
import { parseSite } from "@/lib/schema";
import { saveSite } from "@/lib/storage";
import type { Site } from "@/lib/types";
import { act, blokEkle, editoruAc, fireEvent, screen, tuvalde, waitFor, within } from "./yardimci";

// M7: tuvaldeki düzenlemeler, yeniden yükleme olmadan uyarılara yansıyor.
test("M7: ölü bağlantı uyarısı tuvaldeki değişikliği izliyor", async () => {
  await editoruAc();
  blokEkle("CTA");
  const cta = await tuvalde("CTA");
  // Dokunulmamış varsayılan bağlantı (#contact) ölü sayılmıyor: yeni
  // eklenen blok hemen uyarı vermesin.
  await act(() => new Promise((r) => setTimeout(r, 400)));
  expect(screen.queryByText("1 link goes nowhere")).toBeNull();

  // Kullanıcı düğme yazısını değiştirince bağlantı onun oluyor: #contact
  // sayfada yok, uyarı çıkıyor.
  await act(async () => {
    fireEvent.click(cta);
  });
  const yazi = await waitFor(() => screen.getAllByLabelText("Button text (empty = hidden)")[0]);
  fireEvent.change(yazi, { target: { value: "Yazın bize" } });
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

// M10: etiketsiz bağlantılar (hizmet kartı, logo) da ölü bağlantı uyarısına giriyor.
test("M10: karşılığı olmayan hizmet kartı bağlantısı uyarıda kart adıyla görünüyor", async () => {
  const site: Site = {
    ...parseSite(DEMOLAR.kepenk),
    id: "kart-site",
    pages: [
      {
        slug: "",
        title: "Home",
        nodes: [
          {
            id: "svc",
            type: "Services",
            props: {
              title: "Hizmetler",
              items: [
                { icon: "onay", title: "Montaj", text: "…", href: "/eski-sayfa" },
                // Boş adres "kart tıklanmaz" demek; uyarı değil.
                { icon: "onay", title: "Bakım", text: "…", href: "" },
              ],
            },
          },
          {
            id: "logo",
            type: "LogoStrip",
            props: { items: [{ image: { src: "", alt: "Ortak" }, href: "https://x.dev" }] },
          },
        ],
      },
    ],
  };
  saveSite(site);
  await editoruAc();
  await waitFor(() => expect(screen.getByText("1 link goes nowhere")).toBeTruthy());
  expect(screen.getByText("Montaj → /eski-sayfa")).toBeTruthy();
});

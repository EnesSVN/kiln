import { afterEach, expect, test, vi } from "vitest";
import { DEMOLAR } from "@/app/edit/edit-utils";
import { surumZamani } from "@/app/edit/GecmisPanel";
import { parseSite } from "@/lib/schema";
import { saveSite } from "@/lib/storage";
import { dugme, editoruAc, fireEvent, kayitliSite, screen, waitFor, within, menudenSec } from "./yardimci";

afterEach(() => vi.restoreAllMocks());

const musteri = () => ({ ...parseSite(DEMOLAR.kepenk), id: "musteri" });
const bloklar = () => document.querySelectorAll("[data-puck-component]").length;

test("sıfırdan başlanan site Geçmiş'ten geri geliyor; dönüş de geri alınabiliyor", async () => {
  const asil = musteri();
  saveSite(asil);
  await editoruAc();
  const ilkSayi = bloklar();
  expect(ilkSayi).toBeGreaterThan(0);

  vi.spyOn(window, "confirm").mockReturnValue(true);
  menudenSec("More", "Start over");
  await waitFor(() => expect(bloklar()).toBe(0), { timeout: 15000 });

  fireEvent.click(dugme("History"));
  const panel = screen.getByRole("heading", { name: "Version history" }).closest("aside")!;
  const oge = within(panel).getByText("Before starting over").closest("li")!;
  expect(oge.textContent).toContain(asil.meta.title);
  fireEvent.click(within(oge).getByRole("button", { name: "Restore" }));

  await waitFor(() => expect(bloklar()).toBe(ilkSayi), { timeout: 15000 });
  const site = await kayitliSite();
  expect(site.id).toBe("musteri");
  expect(site.meta.title).toBe(asil.meta.title);
  expect(site.pages[0].nodes.length).toBe(asil.pages[0].nodes.length);
  // Boş hâl geçmişte: dönüş geri alınabiliyor.
  await waitFor(() => expect(within(panel).getByText("Before a restore")).toBeTruthy());
  expect(screen.getByText(/^Site restored to /)).toBeTruthy();
});

test("adlı sürüm saklanıyor ve silinebiliyor", async () => {
  saveSite(musteri());
  await editoruAc();
  fireEvent.click(dugme("History"));
  const panel = screen.getByRole("heading", { name: "Version history" }).closest("aside")!;
  expect(within(panel).getByText(/^No versions yet/)).toBeTruthy();
  fireEvent.change(within(panel).getByLabelText("Name (optional)"), { target: { value: "Teklif öncesi" } });
  fireEvent.click(within(panel).getByRole("button", { name: "Save current state as a version" }));
  const oge = (await within(panel).findByText("Teklif öncesi")).closest("li")!;
  expect(oge.textContent).toMatch(/^Today, /);
  vi.spyOn(window, "confirm").mockReturnValue(true);
  fireEvent.click(within(oge).getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(within(panel).queryByText("Teklif öncesi")).toBeNull());
});

test("sürüm zamanı bugün, dün ve daha eskisi için okunur", () => {
  const simdi = new Date(2026, 11, 17, 15, 0);
  expect(surumZamani(new Date(2026, 11, 17, 9, 5).getTime(), "tr", simdi)).toBe("Bugün 09:05");
  expect(surumZamani(new Date(2026, 11, 16, 23, 40).getTime(), "tr", simdi)).toBe("Dün 23:40");
  expect(surumZamani(new Date(2026, 11, 12, 9, 30).getTime(), "en", simdi)).toMatch(/12 Dec 2026/);
});

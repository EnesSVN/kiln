import { afterEach, expect, test, vi } from "vitest";
import { DEMOLAR } from "@/app/edit/edit-utils";
import { parseSite } from "@/lib/schema";
import { loadSite } from "@/lib/storage";
import type { Site } from "@/lib/types";
import { act, editoruAc, fireEvent, indirmeleriYakala, kayitliSite, screen, waitFor } from "./yardimci";

afterEach(() => vi.restoreAllMocks());

// M29 · M64 · M36: okunamayan kayıt kurtarılabilmeli, hiçbir zaman ezilmemeli.

function sagSite(id: string, baslik: string): Site {
  return { ...parseSite(DEMOLAR.kepenk), id, meta: { ...parseSite(DEMOLAR.kepenk).meta, title: baslik } };
}

/** Depoya şemadan geçmeyen bir site koyar. */
function depoyaYaz(siteler: Record<string, unknown>, gecerli: string) {
  localStorage.setItem("kiln:schema", "2");
  localStorage.setItem("kiln:sites", JSON.stringify(siteler));
  localStorage.setItem("kiln:current", gecerli);
}

test("M64: açılıştaki bozuk site 'Onar ve aç' ile aynı kimlikle onarılıp açılıyor", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const bozuk = { ...sagSite("k", "Bozuk"), meta: { ...sagSite("k", "x").meta, title: 42 } };
  const blokSayisi = bozuk.pages[0].nodes.length;
  depoyaYaz({ k: bozuk }, "k");
  await editoruAc();
  await screen.findByText("Your saved site could not be read");
  expect(screen.getByRole("button", { name: "Download it as JSON" })).toBeTruthy();
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Repair and open" }));
  });
  await screen.findByText("Site repaired and opened");
  expect(screen.getByText(/meta\.title: reset to its default/)).toBeTruthy();
  const site = await kayitliSite();
  expect(site.id).toBe("k");
  expect(site.pages[0].nodes).toHaveLength(blokSayisi);
});

test("M29: menüden açılan bozuk site de kurtarma şeridini gösteriyor", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const bozuk = sagSite("k", "Bozuk site");
  const ilk = bozuk.pages[0].nodes[0].id;
  delete (bozuk.pages[0].nodes[0] as { type?: string }).type;
  depoyaYaz({ a1: sagSite("a1", "Sağlam"), k: bozuk }, "a1");
  await editoruAc();
  fireEvent.click(screen.getByRole("button", { name: /^Sites/ }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Bozuk site" }));
  // "JSON yüklenemedi" değil: neyin bozuk olduğu, onarma ve indirme.
  await screen.findByText("Your saved site could not be read");
  expect(screen.getByText(/pages\.0\.nodes\.0\.type/)).toBeTruthy();
  expect(screen.queryByText(/Could not load JSON/)).toBeNull();
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Repair and open" }));
  });
  await screen.findByText("Site repaired and opened");
  const site = await kayitliSite();
  expect(site.id).toBe("k");
  expect(site.pages[0].nodes.some((n) => n.id === ilk)).toBe(false);
  expect(site.meta.title).toBe("Bozuk site");
});

test("M36: okunamayan depo indirilebiliyor ve ilk kayıttan önce yedekleniyor", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const ham = '{"a1": {"id": "a1", "meta": {"title": "Kayıp"';
  localStorage.setItem("kiln:schema", "2");
  localStorage.setItem("kiln:sites", ham);
  const indirilen = indirmeleriYakala();
  await editoruAc();
  await screen.findByText(/Nothing was deleted/);
  expect(screen.queryByRole("button", { name: "Repair and open" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Download it as JSON" }));
  expect(indirilen).toHaveLength(1);
  expect(await indirilen[0].blob.text()).toBe(ham);

  // Boş sitede çalışmaya devam: kayıt bozuk depoyu yedekledikten sonra yazıyor.
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /^Sites/ }));
  });
  fireEvent.click(screen.getByRole("menuitem", { name: "+ New site" }));
  await waitFor(() => expect(loadSite()).toBeTruthy());
  const yedek = Object.keys(localStorage).find((k) => k.startsWith("kiln:sites:bozuk:"));
  expect(yedek).toBeTruthy();
  expect(localStorage.getItem(yedek!)).toBe(ham);
});

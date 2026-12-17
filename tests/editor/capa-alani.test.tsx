import { expect, test } from "vitest";
import { slugify, yazarkenSlug } from "@/puck/fields/AnchorField";
import { act, blokEkle, editoruAc, fireEvent, kayitliSite, screen, tuvalde, waitFor } from "./yardimci";

// M14: Bölüm kimliği alanına harf harf çok kelimeli kimlik yazılabiliyor.
// Eskiden her tuşta sondaki tire silindiği için "a b" yazmak "ab" veriyordu.

test("M14: yazılırken sondaki tire kalıyor, saklanan değerde kalmıyor", () => {
  expect(yazarkenSlug("Hizmet ")).toBe("hizmet-");
  expect(slugify("Hizmet ")).toBe("hizmet");
  expect(yazarkenSlug("  Ön Büro ")).toBe("on-buro-");
  expect(slugify("  Ön Büro ")).toBe("on-buro");
  expect(slugify("###")).toBe("");
});

test("M14: alana harf harf 'Hizmet ve' yazmak hizmet-ve kimliğini veriyor", async () => {
  await editoruAc();
  blokEkle("FAQ");
  const blok = await tuvalde("FAQ");
  await act(async () => {
    fireEvent.click(blok);
  });
  const alan = (await waitFor(() => screen.getAllByLabelText(/^Section id/)[0])) as HTMLInputElement;

  // Hazır kimlik ("faq") silinip yenisi yazılıyor. Her tuşta tarayıcı kutunun
  // o anki değerine yeni harfi ekliyor.
  fireEvent.change(alan, { target: { value: "" } });
  for (const harf of "Hizmet ve") {
    fireEvent.change(alan, { target: { value: alan.value + harf } });
  }
  expect(alan.value).toBe("hizmet-ve");
  const site = await kayitliSite();
  expect(site.pages[0].nodes[0].props.anchorId).toBe("hizmet-ve");

  // Sonda kalan tire saklanmıyor; alandan çıkınca kutudan da gidiyor.
  fireEvent.change(alan, { target: { value: alan.value + " " } });
  expect(alan.value).toBe("hizmet-ve-");
  fireEvent.blur(alan);
  expect(alan.value).toBe("hizmet-ve");
  expect((await kayitliSite()).pages[0].nodes[0].props.anchorId).toBe("hizmet-ve");
});

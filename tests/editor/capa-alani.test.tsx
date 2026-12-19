import { expect, test } from "vitest";
import { slugify, slugWhileTyping } from "@/puck/fields/AnchorField";
import { act, addBlock, openEditor, fireEvent, savedSite, screen, onCanvas, waitFor } from "./yardimci";

// M14: Bölüm kimliği alanına harf harf çok kelimeli kimlik yazılabiliyor.
// Eskiden her tuşta sondaki tire silindiği için "a b" yazmak "ab" veriyordu.

test("M14: yazılırken sondaki tire kalıyor, saklanan değerde kalmıyor", () => {
  expect(slugWhileTyping("Hizmet ")).toBe("hizmet-");
  expect(slugify("Hizmet ")).toBe("hizmet");
  expect(slugWhileTyping("  Ön Büro ")).toBe("on-buro-");
  expect(slugify("  Ön Büro ")).toBe("on-buro");
  expect(slugify("###")).toBe("");
});

test("M14: alana harf harf 'Hizmet ve' yazmak hizmet-ve kimliğini veriyor", async () => {
  await openEditor();
  addBlock("FAQ");
  const block = await onCanvas("FAQ");
  await act(async () => {
    fireEvent.click(block);
  });
  const field = (await waitFor(() => screen.getAllByLabelText(/^Section id/)[0])) as HTMLInputElement;

  // Hazır kimlik ("faq") silinip yenisi yazılıyor. Her tuşta tarayıcı kutunun
  // o anki değerine yeni harfi ekliyor.
  fireEvent.change(field, { target: { value: "" } });
  for (const letter of "Hizmet ve") {
    fireEvent.change(field, { target: { value: field.value + letter } });
  }
  expect(field.value).toBe("hizmet-ve");
  const site = await savedSite();
  expect(site.pages[0].nodes[0].props.anchorId).toBe("hizmet-ve");

  // Sonda kalan tire saklanmıyor; alandan çıkınca kutudan da gidiyor.
  fireEvent.change(field, { target: { value: field.value + " " } });
  expect(field.value).toBe("hizmet-ve-");
  fireEvent.blur(field);
  expect(field.value).toBe("hizmet-ve");
  expect((await savedSite()).pages[0].nodes[0].props.anchorId).toBe("hizmet-ve");
});

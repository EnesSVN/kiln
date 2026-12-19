import { expect, test } from "vitest";
import { slugify, slugWhileTyping } from "@/puck/fields/AnchorField";
import { act, addBlock, openEditor, fireEvent, savedSite, screen, onCanvas, waitFor } from "./helpers";

// M14: a multi-word id can be typed letter by letter into the section id
// field. The trailing hyphen used to be deleted on every key, so typing
// "a b" gave "ab".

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

  // The preset id ("faq") is deleted and a new one typed. On every key the
  // browser appends the new letter to the box's current value.
  fireEvent.change(field, { target: { value: "" } });
  for (const letter of "Hizmet ve") {
    fireEvent.change(field, { target: { value: field.value + letter } });
  }
  expect(field.value).toBe("hizmet-ve");
  const site = await savedSite();
  expect(site.pages[0].nodes[0].props.anchorId).toBe("hizmet-ve");

  // A trailing hyphen is not stored; it leaves the box too when the field loses focus.
  fireEvent.change(field, { target: { value: field.value + " " } });
  expect(field.value).toBe("hizmet-ve-");
  fireEvent.blur(field);
  expect(field.value).toBe("hizmet-ve");
  expect((await savedSite()).pages[0].nodes[0].props.anchorId).toBe("hizmet-ve");
});

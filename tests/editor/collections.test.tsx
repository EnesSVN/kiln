import { afterEach, expect, test, vi } from "vitest";
import { act, addBlock, button, fireEvent, onCanvas, openEditor, savedSite, screen, waitFor, within } from "./helpers";

afterEach(() => vi.restoreAllMocks());

async function openCollections() {
  fireEvent.click(button("Collections"));
  return (await screen.findByRole("heading", { name: "Collections" })).closest("aside") as HTMLElement;
}

test("collections: a collection, a field and an entry are saved, and a Collection block shows the entry", async () => {
  await openEditor();
  let panel = await openCollections();

  fireEvent.change(within(panel).getByLabelText("New collection"), { target: { value: "Projeler" } });
  fireEvent.click(within(panel).getByRole("button", { name: "Add" }));
  panel = (await screen.findByRole("heading", { name: "Projeler" })).closest("aside") as HTMLElement;

  // A second field: a number.
  fireEvent.click(within(panel).getByRole("button", { name: "Add field" }));
  const labels = within(panel).getAllByLabelText("Field name") as HTMLInputElement[];
  fireEvent.change(labels[1], { target: { value: "Alan (m²)" } });
  fireEvent.blur(labels[1]);
  const types = within(panel).getAllByLabelText("Field type") as HTMLSelectElement[];
  fireEvent.change(types[1], { target: { value: "number" } });

  fireEvent.click(within(panel).getByRole("button", { name: "Add entry" }));
  const title = within(panel).getByLabelText("Title") as HTMLInputElement;
  fireEvent.change(title, { target: { value: "Çamlık Evi" } });
  fireEvent.blur(title);
  fireEvent.change(within(panel).getByLabelText("Alan (m²)"), { target: { value: "120" } });

  const site = await savedSite();
  expect(site.collections).toHaveLength(1);
  const [c] = site.collections!;
  expect(c.name).toBe("projeler");
  expect(c.fields.map((f) => [f.key, f.type])).toEqual([
    ["title", "text"],
    ["alanM2", "number"],
  ]);
  expect(c.entries).toEqual([{ slug: "camlik-evi", data: { title: "Çamlık Evi", alanM2: 120 } }]);

  // The block on the canvas, pointed at the collection.
  fireEvent.click(within(panel).getByRole("button", { name: "Close" }));
  addBlock("CollectionList");
  const block = await onCanvas("CollectionList");
  expect(block.textContent).toContain("Choose which collection");
  fireEvent.click(block);
  const field = (await screen.findByRole("combobox", { name: /Collection/ })) as HTMLSelectElement;
  fireEvent.change(field, { target: { value: "projeler" } });
  await waitFor(() => expect(document.querySelector("[data-puck-component^='CollectionList-']")!.textContent).toContain("Çamlık Evi"));
  await act(async () => {});
});

test("collections: deleting a collection asks first and removes it", async () => {
  await openEditor();
  let panel = await openCollections();
  fireEvent.change(within(panel).getByLabelText("New collection"), { target: { value: "Ekip" } });
  fireEvent.click(within(panel).getByRole("button", { name: "Add" }));
  panel = (await screen.findByRole("heading", { name: "Ekip" })).closest("aside") as HTMLElement;
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  fireEvent.click(within(panel).getByRole("button", { name: "Delete this collection" }));
  expect(confirm).toHaveBeenCalled();
  const site = await savedSite();
  expect(site.collections ?? []).toEqual([]);
});

test("collections: a choice field's options can be typed with spaces and commas", async () => {
  await openEditor();
  let panel = await openCollections();
  fireEvent.change(within(panel).getByLabelText("New collection"), { target: { value: "Ürünler" } });
  fireEvent.click(within(panel).getByRole("button", { name: "Add" }));
  panel = (await screen.findByRole("heading", { name: "Ürünler" })).closest("aside") as HTMLElement;
  expect(panel.textContent).not.toMatch(/\b1 entries\b/);

  fireEvent.click(within(panel).getByRole("button", { name: "Add field" }));
  const types = within(panel).getAllByLabelText("Field type") as HTMLSelectElement[];
  fireEvent.change(types[1], { target: { value: "select" } });
  const box = () => within(panel).getByLabelText("Choices") as HTMLInputElement;
  fireEvent.focus(box());
  for (const letter of "Tam boy, Yarım boy") fireEvent.change(box(), { target: { value: box().value + letter } });
  expect(box().value).toBe("Tam boy, Yarım boy");
  fireEvent.blur(box());
  expect(box().value).toBe("Tam boy, Yarım boy");

  const site = await savedSite();
  expect(site.collections![0].fields[1].options).toEqual(["Tam boy", "Yarım boy"]);
});

test("collections: a field key always fits the key rule", async () => {
  const { fieldKey } = await import("@/app/edit/CollectionsPanel");
  const rule = /^[a-z][A-Za-z0-9]{0,39}$/;
  expect(fieldKey("2024 Fiyat", [])).toBe("fiyat");
  expect(fieldKey("1 Price", [])).toBe("price");
  expect(fieldKey("Größe", [])).toBe("grosse");
  expect(fieldKey("Alan (m²)", [])).toBe("alanM2");
  const long = "a".repeat(45);
  const taken = [fieldKey(long, [])];
  const second = fieldKey(long, taken);
  expect(second).not.toBe(taken[0]);
  for (const key of [...taken, second, fieldKey("日本", [])]) expect(key).toMatch(rule);
});

test("collections: entries can be given pages of their own, not under a site address", async () => {
  await openEditor();
  let panel = await openCollections();
  fireEvent.change(within(panel).getByLabelText("New collection"), { target: { value: "Projeler" } });
  fireEvent.click(within(panel).getByRole("button", { name: "Add" }));
  panel = (await screen.findByRole("heading", { name: "Projeler" })).closest("aside") as HTMLElement;
  const box = within(panel).getByLabelText("Each entry has its own page at /projeler/<entry>") as HTMLInputElement;
  expect(box.checked).toBe(false);
  fireEvent.click(box);
  expect((await savedSite()).collections![0].pages).toBe(true);
  fireEvent.click(box);
  expect((await savedSite()).collections![0].pages).toBeUndefined();

  fireEvent.click(within(panel).getByRole("button", { name: /All/ }));
  panel = (await screen.findByRole("heading", { name: "Collections" })).closest("aside") as HTMLElement;
  fireEvent.change(within(panel).getByLabelText("New collection"), { target: { value: "API" } });
  fireEvent.click(within(panel).getByRole("button", { name: "Add" }));
  panel = (await screen.findByRole("heading", { name: "API" })).closest("aside") as HTMLElement;
  expect((within(panel).getByLabelText(/Each entry has its own page/) as HTMLInputElement).disabled).toBe(true);
  expect(panel.textContent).toContain("/api/ is one of the site's own addresses");
});

test("collections: changing or removing a field keeps what fits and asks before dropping anything", async () => {
  await openEditor();
  let panel = await openCollections();
  fireEvent.change(within(panel).getByLabelText("New collection"), { target: { value: "Odalar" } });
  fireEvent.click(within(panel).getByRole("button", { name: "Add" }));
  panel = (await screen.findByRole("heading", { name: "Odalar" })).closest("aside") as HTMLElement;
  fireEvent.click(within(panel).getByRole("button", { name: "Add field" }));
  const labels = within(panel).getAllByLabelText("Field name") as HTMLInputElement[];
  fireEvent.change(labels[1], { target: { value: "Area" } });
  fireEvent.blur(labels[1]);
  fireEvent.click(within(panel).getByRole("button", { name: "Add entry" }));
  const title = within(panel).getByLabelText("Title") as HTMLInputElement;
  fireEvent.change(title, { target: { value: "Mutfak" } });
  fireEvent.change(within(panel).getByLabelText("Area"), { target: { value: "120 m²" } });
  const types = () => within(panel).getAllByLabelText("Field type") as HTMLSelectElement[];
  const data = async () => (await savedSite()).collections![0].entries![0].data;

  // Short text to long text and back: the title stays, nothing is asked.
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  fireEvent.change(types()[0], { target: { value: "textarea" } });
  fireEvent.change(types()[0], { target: { value: "text" } });
  expect((await data()).title).toBe("Mutfak");
  expect(confirm).not.toHaveBeenCalled();

  // "120 m²" cannot be a number: asked, and a no keeps the field as it was.
  fireEvent.change(types()[1], { target: { value: "number" } });
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(types()[1].value).toBe("text");
  expect((await data()).area).toBe("120 m²");

  // Text to a choice: the text becomes a choice and stays chosen.
  fireEvent.change(types()[1], { target: { value: "select" } });
  expect((await savedSite()).collections![0].fields[1].options).toEqual(["120 m²"]);
  expect((await data()).area).toBe("120 m²");

  // Editing the choices letter by letter clears nothing; on leaving the box it asks.
  const box = () => within(panel).getByLabelText("Choices") as HTMLInputElement;
  fireEvent.focus(box());
  fireEvent.change(box(), { target: { value: "120 m" } });
  fireEvent.change(box(), { target: { value: "120 m²" } });
  fireEvent.blur(box());
  expect((await data()).area).toBe("120 m²");
  expect(confirm).toHaveBeenCalledTimes(1);

  // A no to clearing a choice that left the list keeps the entry and puts the
  // choice back in the list: no entry holds a value the list does not offer,
  // which the downloaded project's check would refuse.
  fireEvent.focus(box());
  fireEvent.change(box(), { target: { value: "90 m²" } });
  fireEvent.blur(box());
  expect(confirm).toHaveBeenCalledTimes(2);
  expect((await data()).area).toBe("120 m²");
  expect((await savedSite()).collections![0].fields[1].options).toEqual(["90 m²", "120 m²"]);
  expect(box().value).toBe("90 m², 120 m²");
  expect(within(panel).queryByRole("option", { name: /no longer a choice/ })).toBeNull();
  // Reading the box again without changing it asks nothing.
  fireEvent.focus(box());
  fireEvent.blur(box());
  expect(confirm).toHaveBeenCalledTimes(2);

  // Removing a field with values asks first.
  fireEvent.click(within(panel).getAllByRole("button", { name: "Remove field" })[1]);
  expect(confirm).toHaveBeenCalledTimes(3);
  expect((await data()).area).toBe("120 m²");
  confirm.mockReturnValue(true);
  fireEvent.click(within(panel).getAllByRole("button", { name: "Remove field" })[1]);
  expect("area" in (await data())).toBe(false);
});

test("collections: a choice list survives a type picked by mistake and picked back", async () => {
  await openEditor();
  let panel = await openCollections();
  fireEvent.change(within(panel).getByLabelText("New collection"), { target: { value: "Menu" } });
  fireEvent.click(within(panel).getByRole("button", { name: "Add" }));
  panel = (await screen.findByRole("heading", { name: "Menu" })).closest("aside") as HTMLElement;
  fireEvent.click(within(panel).getByRole("button", { name: "Add field" }));
  const type = () => (within(panel).getAllByLabelText("Field type") as HTMLSelectElement[])[1];
  fireEvent.change(type(), { target: { value: "select" } });
  const box = within(panel).getByLabelText("Choices") as HTMLInputElement;
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value: "Small, Medium, Large" } });
  fireEvent.blur(box);
  fireEvent.change(type(), { target: { value: "text" } });
  fireEvent.change(type(), { target: { value: "select" } });
  await waitFor(async () => expect((await savedSite()).collections![0].fields[1].options).toEqual(["Small", "Medium", "Large"]));
});

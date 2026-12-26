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

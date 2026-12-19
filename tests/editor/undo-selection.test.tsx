import { expect, test } from "vitest";
import { act, addBlock, button, openEditor, fireEvent, screen, onCanvas, waitFor } from "./helpers";

/*
 * Puck's history undoes interface state too: when the first change was
 * undone, the block selection went and the edited fields closed (on a
 * phone the bottom panel went back to the block list). If the undone block
 * is on the page, the selection is kept.
 */
test("undo keeps the selection of the block being edited", async () => {
  await openEditor();
  addBlock("CTA");
  const cta = await onCanvas("CTA");
  await act(() => new Promise((r) => setTimeout(r, 600)));
  await act(async () => {
    fireEvent.click(cta);
  });
  const field = () => screen.queryAllByLabelText("Button text (empty = hidden)")[0] as HTMLInputElement | undefined;
  const first = await waitFor(() => {
    const a = field();
    if (!a) throw new Error("no field");
    return a.value;
  });
  fireEvent.change(field()!, { target: { value: "Yazın bize" } });
  await waitFor(() => expect(field()?.value).toBe("Yazın bize"));

  // Puck writes a field change to the history with a slight delay.
  await act(() => new Promise((r) => setTimeout(r, 600)));
  await act(async () => {
    fireEvent.click(button("Undo"));
  });
  await waitFor(() => expect(field()?.value).toBe(first));
});

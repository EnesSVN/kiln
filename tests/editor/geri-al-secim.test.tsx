import { expect, test } from "vitest";
import { act, addBlock, button, openEditor, fireEvent, screen, onCanvas, waitFor } from "./yardimci";

/*
 * Puck geçmişi arayüz durumunu da geri alıyor: ilk değişiklik geri alınınca
 * blok seçimi gidiyor, düzenlenen alanlar kapanıyordu (telefonda alt panel
 * blok listesine dönüyordu). Geri alınan blok sayfadaysa seçim korunuyor.
 */
test("geri al düzenlenen bloğun seçimini koruyor", async () => {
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
    if (!a) throw new Error("alan yok");
    return a.value;
  });
  fireEvent.change(field()!, { target: { value: "Yazın bize" } });
  await waitFor(() => expect(field()?.value).toBe("Yazın bize"));

  // Puck alan değişikliğini geçmişe biraz gecikmeli yazıyor.
  await act(() => new Promise((r) => setTimeout(r, 600)));
  await act(async () => {
    fireEvent.click(button("Undo"));
  });
  await waitFor(() => expect(field()?.value).toBe(first));
});

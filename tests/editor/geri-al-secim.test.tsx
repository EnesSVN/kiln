import { expect, test } from "vitest";
import { act, blokEkle, dugme, editoruAc, fireEvent, screen, tuvalde, waitFor } from "./yardimci";

/*
 * Puck geçmişi arayüz durumunu da geri alıyor: ilk değişiklik geri alınınca
 * blok seçimi gidiyor, düzenlenen alanlar kapanıyordu (telefonda alt panel
 * blok listesine dönüyordu). Geri alınan blok sayfadaysa seçim korunuyor.
 */
test("geri al düzenlenen bloğun seçimini koruyor", async () => {
  await editoruAc();
  blokEkle("CTA");
  const cta = await tuvalde("CTA");
  await act(() => new Promise((r) => setTimeout(r, 600)));
  await act(async () => {
    fireEvent.click(cta);
  });
  const alan = () => screen.queryAllByLabelText("Button text (empty = hidden)")[0] as HTMLInputElement | undefined;
  const ilk = await waitFor(() => {
    const a = alan();
    if (!a) throw new Error("alan yok");
    return a.value;
  });
  fireEvent.change(alan()!, { target: { value: "Yazın bize" } });
  await waitFor(() => expect(alan()?.value).toBe("Yazın bize"));

  // Puck alan değişikliğini geçmişe biraz gecikmeli yazıyor.
  await act(() => new Promise((r) => setTimeout(r, 600)));
  await act(async () => {
    fireEvent.click(dugme("Undo"));
  });
  await waitFor(() => expect(alan()?.value).toBe(ilk));
});

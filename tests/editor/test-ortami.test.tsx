import { expect, test } from "vitest";
import { REF_ONEK, gorselDepola, gorselleriCoz } from "@/lib/image-store";

/*
 * M90 (D20): görsel deposu testler arasında taşınmamalı. İlk test bir görsel
 * yazıyor; ikinci test aynı başvuruyu çözmeye çalıştığında görseli bulamamalı.
 * Bulursa bir testin kaybettiği görsel öncekinden "kurtarılmış" görünür.
 */
const GORSEL = "data:image/png;base64," + "QUJD".repeat(40);
let ref: string | null = null;

test("ilk test görseli depoya yazıyor", async () => {
  const anahtar = await gorselDepola(GORSEL);
  expect(anahtar).toBeTruthy();
  ref = REF_ONEK + anahtar;
  const { eksik } = await gorselleriCoz({ src: ref });
  expect(eksik).toBe(0);
});

test("sonraki test boş depoyla başlıyor", async () => {
  expect(ref).toBeTruthy();
  const { eksik } = await gorselleriCoz({ src: ref });
  expect(eksik).toBe(1);
});

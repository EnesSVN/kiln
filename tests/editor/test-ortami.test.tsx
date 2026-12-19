import { expect, test } from "vitest";
import { REF_PREFIX, storeImage, resolveImages } from "@/lib/image-store";

/*
 * M90 (D20): görsel deposu testler arasında taşınmamalı. İlk test bir görsel
 * yazıyor; ikinci test aynı başvuruyu çözmeye çalıştığında görseli bulamamalı.
 * Bulursa bir testin kaybettiği görsel öncekinden "kurtarılmış" görünür.
 */
const IMAGE = "data:image/png;base64," + "QUJD".repeat(40);
let ref: string | null = null;

test("ilk test görseli depoya yazıyor", async () => {
  const key = await storeImage(IMAGE);
  expect(key).toBeTruthy();
  ref = REF_PREFIX + key;
  const { missing } = await resolveImages({ src: ref });
  expect(missing).toBe(0);
});

test("sonraki test boş depoyla başlıyor", async () => {
  expect(ref).toBeTruthy();
  const { missing } = await resolveImages({ src: ref });
  expect(missing).toBe(1);
});

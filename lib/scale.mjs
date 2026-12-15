/**
 * Boşluk ölçeği — tek doğruluk kaynağı.
 *
 * Neden .mjs: aynı ölçeği hem bloklar (lib/responsive.ts) hem de export
 * (lib/export-core.mjs, düz JS) kullanıyor. Eskiden export ölçeği
 * responsive.ts'ten düzenli ifadeyle okuyup yuvarlama kuralını ikinci kez
 * yazıyordu; iki kopya sessizce ayrışabilirdi.
 *
 * Anahtar piksel, değer Tailwind basamağı: 16 → "4" → p-4.
 */

/** @type {Readonly<Record<number, string>>} */
export const SCALE = Object.freeze({
  0: "0",
  4: "1",
  8: "2",
  12: "3",
  16: "4",
  24: "6",
  32: "8",
  48: "12",
  64: "16",
  96: "24",
});

/** @type {readonly number[]} */
export const STEPS = Object.freeze(Object.keys(SCALE).map(Number));

/**
 * Ölçek dışı değeri en yakın basamağa çeker.
 *
 * Sessizce yuvarlamak tehlikeli: editörden geçmeyen elle yazılmış bir JSON'da
 * `padding: 20` yazarsan 16'ya düşer ve bunu hiç fark etmezsin. Uyarıyı
 * çağıran basar (lib/responsive.ts development'ta basıyor).
 *
 * @param {number} v
 * @returns {number}
 */
export function nearestStep(v) {
  if (SCALE[v] !== undefined) return v;
  return STEPS.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
}

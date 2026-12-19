/**
 * Kırpma çerçevesinin hesabı — saf işlevler, DOM yok.
 *
 * Çerçeve görselin kesri olarak tutuluyor (0–1): ekrandaki önizleme kaç
 * piksel olursa olsun aynı kutu, kırpma sırasında gerçek piksele çevriliyor.
 * Oran ise PİKSEL oranı (16:9 gibi); kesirlere geçerken görselin kendi
 * en/boy oranıyla düzeltiliyor.
 *
 * ZIP'e GİTMEZ (puck/ studio'ya ait).
 */

export type Box = { x: number; y: number; w: number; h: number };
export type Corner = "nw" | "ne" | "sw" | "se";
export type Size = { w: number; h: number };

/** Çerçevenin en küçük kenarı (görselin yüzde 5'i). */
export const MIN_SIZE = 0.05;

/** Biçim seçenekleri; null serbest. */
export const RATIOS: { name: string; aspectRatio: number | null }[] = [
  { name: "free", aspectRatio: null },
  { name: "1:1", aspectRatio: 1 },
  { name: "4:3", aspectRatio: 4 / 3 },
  { name: "3:2", aspectRatio: 3 / 2 },
  { name: "16:9", aspectRatio: 16 / 9 },
  { name: "3:4", aspectRatio: 3 / 4 },
];

const clampPercent = (n: number, alt: number, max: number) => Math.min(max, Math.max(alt, n));

/** Piksel oranını kesir oranına (w/h) çevirir. */
function fractionRatio(aspectRatio: number, size: Size): number {
  return (aspectRatio * size.h) / size.w;
}

/** Bütün görsel. */
export const FULL: Box = { x: 0, y: 0, w: 1, h: 1 };

/** İstenen orana sığan en büyük, ortalanmış çerçeve. Oran yoksa bütün görsel. */
export function ratioBox(aspectRatio: number | null, size: Size): Box {
  if (!aspectRatio) return { ...FULL };
  const r = fractionRatio(aspectRatio, size);
  const w = r >= 1 ? 1 : r;
  const h = r >= 1 ? 1 / r : 1;
  return { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
}

/**
 * Var olan çerçeveyi yeni orana getirir: merkezi yerinde kalıyor, alanı
 * olabildiğince korunuyor, görselin dışına taşmıyor.
 */
export function fitToRatio(k: Box, aspectRatio: number | null, size: Size): Box {
  if (!aspectRatio) return k;
  const r = fractionRatio(aspectRatio, size);
  const field = k.w * k.h;
  let w = Math.sqrt(field * r);
  let h = w / r;
  // Görselden büyükse sığana kadar küçült.
  const shrink = Math.min(1, 1 / w, 1 / h);
  w *= shrink;
  h *= shrink;
  const mx = k.x + k.w / 2;
  const my = k.y + k.h / 2;
  return {
    x: clampPercent(mx - w / 2, 0, 1 - w),
    y: clampPercent(my - h / 2, 0, 1 - h),
    w,
    h,
  };
}

/** Çerçeveyi taşır; görselin dışına çıkmıyor. */
export function isRename(k: Box, dx: number, dy: number): Box {
  return { ...k, x: clampPercent(k.x + dx, 0, 1 - k.w), y: clampPercent(k.y + dy, 0, 1 - k.h) };
}

/**
 * Bir köşeden boyutlandırır: karşı köşe yerinde kalıyor. Oran verilmişse
 * yükseklik genişliğe göre ayarlanıyor; görsele sığmazsa ikisi birlikte
 * küçülüyor.
 */
export function resizeBox(k: Box, radius: Corner, dx: number, dy: number, aspectRatio: number | null, size: Size): Box {
  const west = radius === "nw" || radius === "sw";
  const north = radius === "nw" || radius === "ne";
  // Sabit kalan (karşı) köşe.
  const ax = west ? k.x + k.w : k.x;
  const anchorY = north ? k.y + k.h : k.y;
  // Sürüklenen köşenin yeni yeri.
  let px = (west ? k.x : k.x + k.w) + dx;
  let py = (north ? k.y : k.y + k.h) + dy;
  px = west ? clampPercent(px, 0, ax - MIN_SIZE) : clampPercent(px, ax + MIN_SIZE, 1);
  py = north ? clampPercent(py, 0, anchorY - MIN_SIZE) : clampPercent(py, anchorY + MIN_SIZE, 1);
  let w = Math.abs(px - ax);
  let h = Math.abs(py - anchorY);

  if (aspectRatio) {
    const r = fractionRatio(aspectRatio, size);
    const freeW = west ? ax : 1 - ax;
    const freeH = north ? anchorY : 1 - anchorY;
    h = w / r;
    if (h > freeH) {
      h = freeH;
      w = h * r;
    }
    if (w > freeW) {
      w = freeW;
      h = w / r;
    }
  }

  return { x: west ? ax - w : ax, y: north ? anchorY - h : anchorY, w, h };
}

/** Çerçevenin gerçek piksel karşılığı (tam sayı, en az 1). */
export function pixelBox(k: Box, size: Size): { sx: number; sy: number; sw: number; sh: number } {
  const sx = Math.round(clampPercent(k.x, 0, 1) * size.w);
  const sy = Math.round(clampPercent(k.y, 0, 1) * size.h);
  const sw = Math.max(1, Math.min(size.w - sx, Math.round(k.w * size.w)));
  const sh = Math.max(1, Math.min(size.h - sy, Math.round(k.h * size.h)));
  return { sx, sy, sw, sh };
}

/** Çerçeve bütün görsel mi (kırpacak bir şey yok)? */
export function isFull(k: Box): boolean {
  const e = 0.001;
  return k.x < e && k.y < e && k.w > 1 - e && k.h > 1 - e;
}

/**
 * Kırpılabilir mi: yalnızca yüklenip gömülmüş piksel görseller. SVG'yi
 * kırpmak onu piksele çevirirdi; hareketli GIF tek kareye düşerdi; adresle
 * bağlanan görsel başka sitede durduğu için tarayıcı pikselini okutmuyor.
 */
export function isCroppable(src: string | undefined): boolean {
  return !!src && /^data:image\/(png|jpe?g|webp|avif|bmp)[;,]/i.test(src);
}

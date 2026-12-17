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

export type Kutu = { x: number; y: number; w: number; h: number };
export type Kose = "nw" | "ne" | "sw" | "se";
export type Olcu = { w: number; h: number };

/** Çerçevenin en küçük kenarı (görselin yüzde 5'i). */
export const EN_KUCUK = 0.05;

/** Biçim seçenekleri; null serbest. */
export const ORANLAR: { ad: string; oran: number | null }[] = [
  { ad: "free", oran: null },
  { ad: "1:1", oran: 1 },
  { ad: "4:3", oran: 4 / 3 },
  { ad: "3:2", oran: 3 / 2 },
  { ad: "16:9", oran: 16 / 9 },
  { ad: "3:4", oran: 3 / 4 },
];

const sinirla = (n: number, alt: number, ust: number) => Math.min(ust, Math.max(alt, n));

/** Piksel oranını kesir oranına (w/h) çevirir. */
function kesirOrani(oran: number, olcu: Olcu): number {
  return (oran * olcu.h) / olcu.w;
}

/** Bütün görsel. */
export const TAMAMI: Kutu = { x: 0, y: 0, w: 1, h: 1 };

/** İstenen orana sığan en büyük, ortalanmış çerçeve. Oran yoksa bütün görsel. */
export function oranliKutu(oran: number | null, olcu: Olcu): Kutu {
  if (!oran) return { ...TAMAMI };
  const r = kesirOrani(oran, olcu);
  const w = r >= 1 ? 1 : r;
  const h = r >= 1 ? 1 / r : 1;
  return { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
}

/**
 * Var olan çerçeveyi yeni orana getirir: merkezi yerinde kalıyor, alanı
 * olabildiğince korunuyor, görselin dışına taşmıyor.
 */
export function oranaGetir(k: Kutu, oran: number | null, olcu: Olcu): Kutu {
  if (!oran) return k;
  const r = kesirOrani(oran, olcu);
  const alan = k.w * k.h;
  let w = Math.sqrt(alan * r);
  let h = w / r;
  // Görselden büyükse sığana kadar küçült.
  const kucult = Math.min(1, 1 / w, 1 / h);
  w *= kucult;
  h *= kucult;
  const mx = k.x + k.w / 2;
  const my = k.y + k.h / 2;
  return {
    x: sinirla(mx - w / 2, 0, 1 - w),
    y: sinirla(my - h / 2, 0, 1 - h),
    w,
    h,
  };
}

/** Çerçeveyi taşır; görselin dışına çıkmıyor. */
export function tasi(k: Kutu, dx: number, dy: number): Kutu {
  return { ...k, x: sinirla(k.x + dx, 0, 1 - k.w), y: sinirla(k.y + dy, 0, 1 - k.h) };
}

/**
 * Bir köşeden boyutlandırır: karşı köşe yerinde kalıyor. Oran verilmişse
 * yükseklik genişliğe göre ayarlanıyor; görsele sığmazsa ikisi birlikte
 * küçülüyor.
 */
export function boyutla(k: Kutu, kose: Kose, dx: number, dy: number, oran: number | null, olcu: Olcu): Kutu {
  const bati = kose === "nw" || kose === "sw";
  const kuzey = kose === "nw" || kose === "ne";
  // Sabit kalan (karşı) köşe.
  const ax = bati ? k.x + k.w : k.x;
  const ay = kuzey ? k.y + k.h : k.y;
  // Sürüklenen köşenin yeni yeri.
  let px = (bati ? k.x : k.x + k.w) + dx;
  let py = (kuzey ? k.y : k.y + k.h) + dy;
  px = bati ? sinirla(px, 0, ax - EN_KUCUK) : sinirla(px, ax + EN_KUCUK, 1);
  py = kuzey ? sinirla(py, 0, ay - EN_KUCUK) : sinirla(py, ay + EN_KUCUK, 1);
  let w = Math.abs(px - ax);
  let h = Math.abs(py - ay);

  if (oran) {
    const r = kesirOrani(oran, olcu);
    const bosW = bati ? ax : 1 - ax;
    const bosH = kuzey ? ay : 1 - ay;
    h = w / r;
    if (h > bosH) {
      h = bosH;
      w = h * r;
    }
    if (w > bosW) {
      w = bosW;
      h = w / r;
    }
  }

  return { x: bati ? ax - w : ax, y: kuzey ? ay - h : ay, w, h };
}

/** Çerçevenin gerçek piksel karşılığı (tam sayı, en az 1). */
export function pikselKutu(k: Kutu, olcu: Olcu): { sx: number; sy: number; sw: number; sh: number } {
  const sx = Math.round(sinirla(k.x, 0, 1) * olcu.w);
  const sy = Math.round(sinirla(k.y, 0, 1) * olcu.h);
  const sw = Math.max(1, Math.min(olcu.w - sx, Math.round(k.w * olcu.w)));
  const sh = Math.max(1, Math.min(olcu.h - sy, Math.round(k.h * olcu.h)));
  return { sx, sy, sw, sh };
}

/** Çerçeve bütün görsel mi (kırpacak bir şey yok)? */
export function tamamiMi(k: Kutu): boolean {
  const e = 0.001;
  return k.x < e && k.y < e && k.w > 1 - e && k.h > 1 - e;
}

/**
 * Kırpılabilir mi: yalnızca yüklenip gömülmüş piksel görseller. SVG'yi
 * kırpmak onu piksele çevirirdi; hareketli GIF tek kareye düşerdi; adresle
 * bağlanan görsel başka sitede durduğu için tarayıcı pikselini okutmuyor.
 */
export function kirpilabilir(src: string | undefined): boolean {
  return !!src && /^data:image\/(png|jpe?g|webp|avif|bmp)[;,]/i.test(src);
}

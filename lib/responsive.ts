import { SCALE, STEPS, nearestStep } from "./scale.mjs";
import type { Responsive } from "./types";

/**
 * Ölçek dışı değeri en yakın basamağa çeker; development'ta uyarır.
 * Production'da uyarı yok, davranış aynı.
 */
function step(v: number, prefix: string): string {
  const nearest = nearestStep(v);
  if (nearest !== v && process.env.NODE_ENV !== "production") {
    console.warn(
      `[resp] "${prefix}" için ölçek dışı değer: ${v} → ${nearest} olarak yuvarlandı. ` +
        `İzin verilen basamaklar: ${STEPS.join(", ")}`,
    );
  }
  return SCALE[nearest];
}

/**
 * resp() — sistemin kalbi.
 *
 * Kullanıcı media query yazmaz, {base, md, lg} yazar. Burası onu
 * Tailwind sınıflarına çevirir.
 *
 * Ölçek SABİT. Keyfi değer `p-[37px]` üretir; o sınıf kaynak dosyalarda
 * geçmediği için Tailwind onu ne studio'da ne de çıktı repo'sunda derler.
 * Bu yüzden ölçek dışı sayılar en yakın basamağa yuvarlanır.
 *
 * Bu sınıflar JSON'dan runtime'da üretildiği için Tailwind'in tarayıcısı
 * onları göremez — app/globals.css içindeki `@source inline(...)` satırı
 * hepsini güvenli listeye alır. Yeni bir prefix kullanacaksan oraya da ekle.
 */
export function resp(
  v: Responsive<number> | undefined,
  prefix: string,
): string {
  if (v === undefined || v === null) return "";
  if (typeof v === "number") return `${prefix}-${step(v, prefix)}`;

  return [
    v.base !== undefined && `${prefix}-${step(v.base, prefix)}`,
    v.md !== undefined && `md:${prefix}-${step(v.md, prefix)}`,
    v.lg !== undefined && `lg:${prefix}-${step(v.lg, prefix)}`,
  ]
    .filter(Boolean)
    .join(" ");
}

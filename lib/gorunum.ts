import type { CSSProperties } from "react";
import type { Gorunum } from "./types";

/**
 * Bir bloğun "Görünüm" ayarlarını HTML niteliklerine çevirir.
 *
 * Bloklar renk, köşe, yazı boyu ve genişliği CSS değişkenlerinden okuyor
 * (var(--c-bg), var(--radius), var(--fs-h2)...). Bu yüzden bloğun içine
 * dokunmak gerekmiyor: bloğu saran öğede değişkenleri yerel olarak ezmek
 * yetiyor, içerideki her şey kendiliğinden değişiyor. Sarıcı
 * `display: contents` ile çiziliyor, yani sayfada kutu oluşturmuyor;
 * yapışkan menü ve sabit düğmeler eskisi gibi çalışıyor.
 *
 * Hazır seçenekler (yüzey, vurgu, ters zemin; ortalı hiza; yazı ölçeği)
 * tokens.css'teki nitelik seçicileriyle çalışıyor, çünkü renkleri temadan
 * hesaplanıyor. Özel değerler (kendi zemin rengin, köşe, genişlik) satır
 * içi değişken olarak yazılıyor.
 *
 * Hiçbir ayar seçilmediyse null döner: blok sarılmaz, sayfa eskisinin
 * birebir aynısı kalır.
 *
 * Studio önizlemesi, editör tuvali ve indirilen proje (Next ve Astro) aynı
 * fonksiyonu kullanıyor.
 */

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/** Değerler satır içi stile giriyor: sayı olmayan ya da aralık dışı olan atılıyor. */
function sayi(v: unknown, en: number, ust: number): number | undefined {
  if (typeof v !== "number" || !Number.isFinite(v)) return undefined;
  return Math.min(ust, Math.max(en, Math.round(v)));
}

function rgb(hex: string): [number, number, number] {
  let h = hex.slice(1);
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

/** `a` renginin `oran` kadarını `b`'ye karıştırır. */
function karistir(a: string, b: string, oran: number): string {
  const A = rgb(a);
  const B = rgb(b);
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(B[i] + (A[i] - B[i]) * oran)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

function koyu(hex: string): boolean {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.2;
}

/**
 * Kendi seçtiğin zemin rengi. Metin rengi temanın açık ya da koyu rengi
 * (hangisi okunuyorsa); ikincil metin, kart yüzeyi ve kenarlık zemine göre
 * hesaplanıyor.
 */
function ozelZemin(hex: string): Record<string, string> {
  const k = koyu(hex);
  const uc = k ? "#ffffff" : "#000000";
  return {
    "--c-bg": hex,
    "--c-fg": k ? "var(--t-acik)" : "var(--t-koyu)",
    "--c-muted": karistir(uc, hex, k ? 0.72 : 0.6),
    "--c-surface": karistir(uc, hex, k ? 0.08 : 0.04),
    "--c-border": karistir(uc, hex, 0.18),
    "--c-field": karistir(uc, hex, 0.5),
  };
}

export const HAZIR_ZEMINLER = ["yuzey", "vurgu", "ters"] as const;

export type GorunumNitelikleri = {
  "data-gorunum": "";
  "data-zemin"?: string;
  "data-hiza"?: string;
  "data-yazi"?: "";
  style: CSSProperties & Record<`--${string}`, string>;
};

export function gorunumNitelikleri(g: Gorunum | undefined | null): GorunumNitelikleri | null {
  if (!g || typeof g !== "object") return null;
  const style: Record<string, string> = { display: "contents" };
  const out: GorunumNitelikleri = { "data-gorunum": "", style: style as GorunumNitelikleri["style"] };
  let bos = true;

  const zemin = g.zemin;
  if (typeof zemin === "string" && (HAZIR_ZEMINLER as readonly string[]).includes(zemin)) {
    out["data-zemin"] = zemin;
    bos = false;
  } else if (typeof zemin === "string" && HEX.test(zemin)) {
    Object.assign(style, ozelZemin(zemin));
    bos = false;
  }

  if (g.hiza === "orta" || g.hiza === "sag") {
    out["data-hiza"] = g.hiza;
    bos = false;
  }

  const kose = sayi(g.kose, 0, 64);
  if (kose !== undefined) {
    style["--radius"] = `${kose}px`;
    bos = false;
  }

  const yazi = sayi(g.yazi, 50, 200);
  if (yazi !== undefined && yazi !== 100) {
    out["data-yazi"] = "";
    style["--yazi"] = String(yazi / 100);
    bos = false;
  }

  // 0 = tam genişlik (kenardan kenara).
  const genislik = sayi(g.genislik, 0, 2400);
  if (genislik !== undefined) {
    style["--genislik"] = genislik === 0 ? "100%" : `${Math.max(320, genislik)}px`;
    bos = false;
  }

  return bos ? null : out;
}

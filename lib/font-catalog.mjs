/**
 * Font kataloğu — düz JS, next/font'a bağlı değil.
 *
 * Studio (lib/fonts.ts) buradan yükleyicileri kurar, export (export-core)
 * buradan çıktı repo'sunun layout.tsx'ini üretir. Tek liste, iki tüketici.
 *
 * SUBSET NOTU: latin-ext ŞART. Türkçe'nin ğ ş ı İ karakterleri latin
 * subset'inde yok — sadece "latin" ile başlıklarda tofu kutuları çıkar.
 *
 * Hepsi variable font: next/font'a weight vermiyoruz, tam eksen geliyor.
 * `weights` o eksenin aralığı; Astro çıktısı fontu bu aralıkla istiyor
 * (Astro aralık verilmezse yalnızca 400'ü indiriyor).
 */
export const FONT_SUBSETS = ["latin", "latin-ext"];

export const FONT_CATALOG = {
  inter: { label: "Inter", google: "Inter", kind: "sans", weights: "100 900" },
  figtree: { label: "Figtree", google: "Figtree", kind: "sans", weights: "300 900" },
  manrope: { label: "Manrope", google: "Manrope", kind: "sans", weights: "200 800" },
  dmSans: { label: "DM Sans", google: "DM_Sans", kind: "sans", weights: "100 1000" },
  spaceGrotesk: { label: "Space Grotesk", google: "Space_Grotesk", kind: "sans", weights: "300 700" },
  sourceSerif: { label: "Source Serif 4", google: "Source_Serif_4", kind: "serif", weights: "200 900" },
  lora: { label: "Lora", google: "Lora", kind: "serif", weights: "400 700" },
  playfair: { label: "Playfair Display", google: "Playfair_Display", kind: "serif", weights: "400 900" },
};

export const FONT_KEYS = Object.keys(FONT_CATALOG);

const FALLBACK = {
  sans: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
  serif: "ui-serif, Georgia, 'Times New Roman', serif",
};

/** next/font'un `fallback` seçeneğine verilecek biçim. */
const FALLBACK_LIST = {
  sans: ["ui-sans-serif", "system-ui", "sans-serif"],
  serif: ["ui-serif", "Georgia", "serif"],
};

export function fallbackList(key) {
  const entry = isCatalogKey(key) ? FONT_CATALOG[key] : undefined;
  return FALLBACK_LIST[entry ? entry.kind : "sans"];
}

export const SYSTEM_STACK = FALLBACK.sans;

/** Katalogdaki fontun yedek yığını. */
export function fallbackStack(key) {
  const entry = isCatalogKey(key) ? FONT_CATALOG[key] : undefined;
  return entry ? FALLBACK[entry.kind] : SYSTEM_STACK;
}

/**
 * Token'daki değer katalog anahtarı mı, yoksa elle yazılmış bir CSS yığını mı?
 * Elle yazılmış JSON'lar bozulmasın diye ikisi de kabul ediliyor.
 */
export function isCatalogKey(value) {
  // `in` değil: "constructor" ya da "toString" prototipten geliyor ve katalog
  // anahtarı sanılınca export `undefined({` gibi derlenmeyen kod üretiyordu.
  return typeof value === "string" && Object.hasOwn(FONT_CATALOG, value);
}

/**
 * Font catalog — plain JS, not tied to next/font.
 *
 * The studio (lib/fonts.ts) sets up its loaders from here, and the export
 * (export-core) produces the output repo's layout.tsx from here. One list,
 * two consumers.
 *
 * SUBSET NOTE: latin-ext is REQUIRED. Turkish characters ğ ş ı İ are not in
 * the latin subset — with "latin" only, headings show tofu boxes.
 *
 * All are variable fonts: we pass no weight to next/font, the full axis
 * comes. `weights` is that axis's range; the Astro output requests the font
 * with this range (without a range, Astro downloads only 400).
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

/** The format for next/font's `fallback` option. */
const FALLBACK_LIST = {
  sans: ["ui-sans-serif", "system-ui", "sans-serif"],
  serif: ["ui-serif", "Georgia", "serif"],
};

export function fallbackList(key) {
  const entry = isCatalogKey(key) ? FONT_CATALOG[key] : undefined;
  return FALLBACK_LIST[entry ? entry.kind : "sans"];
}

export const SYSTEM_STACK = FALLBACK.sans;

/** The fallback stack of a catalog font. */
export function fallbackStack(key) {
  const entry = isCatalogKey(key) ? FONT_CATALOG[key] : undefined;
  return entry ? FALLBACK[entry.kind] : SYSTEM_STACK;
}

/**
 * Is the token's value a catalog key, or a hand-written CSS stack? Both
 * are accepted, so hand-written JSON files do not break.
 */
export function isCatalogKey(value) {
  // Not `in`: "constructor" or "toString" come from the prototype, and when
  // mistaken for a catalog key the export produced code that does not
  // compile, like `undefined({`.
  return typeof value === "string" && Object.hasOwn(FONT_CATALOG, value);
}

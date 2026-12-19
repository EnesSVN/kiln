import {
  DM_Sans,
  Figtree,
  Inter,
  Lora,
  Manrope,
  Playfair_Display,
  Source_Serif_4,
  Space_Grotesk,
} from "next/font/google";
import { FONT_CATALOG, FONT_KEYS, fallbackStack, SYSTEM_STACK, isCatalogKey } from "./font-catalog.mjs";

/**
 * next/font loaders on the studio side.
 *
 * next/font calls MUST BE STATIC — they cannot be generated in a loop, so
 * the catalog and this file are matched by hand. The check below shouts in
 * development if the two drift apart.
 *
 * The studio loads all 8 fonts (it is a tool, not the product). ONLY the
 * two chosen fonts go into the output repo — the export generates that
 * code.
 *
 * This file does NOT go into the export.
 */
/**
 * The arguments of next/font loaders MUST BE COMPLETELY FLAT: every call
 * has to be assigned to its own const and object fields written out
 * literally. Spreading a shared `opts` object or using a shorthand field
 * (like "subsets,") breaks the compiler plugin — hence the repetition.
 */
const inter = Inter({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--kiln-inter",
  // NO preload: the catalog has 8 fonts; preloading all of them linked 16
  // font files (~450 KB) to every page and delayed LCP by seconds on a slow
  // connection. Fonts load when the CSS refers to them; display:swap shows
  // the fallback font meanwhile.
  preload: false,
});

const figtree = Figtree({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--kiln-figtree",
  // NO preload: the catalog has 8 fonts; preloading all of them linked 16
  // font files (~450 KB) to every page and delayed LCP by seconds on a slow
  // connection. Fonts load when the CSS refers to them; display:swap shows
  // the fallback font meanwhile.
  preload: false,
});

const manrope = Manrope({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--kiln-manrope",
  // NO preload: the catalog has 8 fonts; preloading all of them linked 16
  // font files (~450 KB) to every page and delayed LCP by seconds on a slow
  // connection. Fonts load when the CSS refers to them; display:swap shows
  // the fallback font meanwhile.
  preload: false,
});

const dmSans = DM_Sans({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--kiln-dmsans",
  // NO preload: the catalog has 8 fonts; preloading all of them linked 16
  // font files (~450 KB) to every page and delayed LCP by seconds on a slow
  // connection. Fonts load when the CSS refers to them; display:swap shows
  // the fallback font meanwhile.
  preload: false,
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--kiln-spacegrotesk",
  // NO preload: the catalog has 8 fonts; preloading all of them linked 16
  // font files (~450 KB) to every page and delayed LCP by seconds on a slow
  // connection. Fonts load when the CSS refers to them; display:swap shows
  // the fallback font meanwhile.
  preload: false,
});

const sourceSerif = Source_Serif_4({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--kiln-sourceserif",
  // NO preload: the catalog has 8 fonts; preloading all of them linked 16
  // font files (~450 KB) to every page and delayed LCP by seconds on a slow
  // connection. Fonts load when the CSS refers to them; display:swap shows
  // the fallback font meanwhile.
  preload: false,
});

const lora = Lora({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--kiln-lora",
  // NO preload: the catalog has 8 fonts; preloading all of them linked 16
  // font files (~450 KB) to every page and delayed LCP by seconds on a slow
  // connection. Fonts load when the CSS refers to them; display:swap shows
  // the fallback font meanwhile.
  preload: false,
});

const playfair = Playfair_Display({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--kiln-playfair",
  // NO preload: the catalog has 8 fonts; preloading all of them linked 16
  // font files (~450 KB) to every page and delayed LCP by seconds on a slow
  // connection. Fonts load when the CSS refers to them; display:swap shows
  // the fallback font meanwhile.
  preload: false,
});

const LOADERS = {
  inter,
  figtree,
  manrope,
  dmSans,
  spaceGrotesk,
  sourceSerif,
  lora,
  playfair,
};

if (process.env.NODE_ENV !== "production") {
  const missing = FONT_KEYS.filter((k) => !(k in LOADERS));
  const extra = Object.keys(LOADERS).filter((k) => !FONT_KEYS.includes(k));
  if (missing.length || extra.length) {
    console.error(
      `[fonts] the catalog and the loaders drifted apart — missing: ${missing}, extra: ${extra}`,
    );
  }
}

/**
 * The variable classes of ALL fonts in the catalog.
 *
 * ONLY for /edit: all eight must be linked so the preview switches right
 * away when the font changes in the theme panel.
 *
 * DON'T USE on the landing page or /preview — this class makes all eight
 * fonts preload (~450 KB, 16 files) and delays LCP by seconds on a slow
 * connection (measured in Lighthouse). Those use fontVariablesFor().
 */
export const allFontVariables = Object.values(LOADERS)
  .map((f) => f.variable)
  .join(" ");

/** The variable classes of only the fonts this site uses. */
export function fontVariablesFor(font: { heading: string; body: string }): string {
  const keys = [font.heading, font.body].filter(
    (k, i, arr) => isCatalogKey(k) && arr.indexOf(k) === i,
  ) as (keyof typeof LOADERS)[];
  return keys.map((k) => LOADERS[k].variable).join(" ");
}

/**
 * Turns a token value into a real CSS font-family stack.
 * If it is not a catalog key, the value is used as is (hand-written JSON).
 */
export function fontStack(value: string): string {
  if (!isCatalogKey(value)) return value || SYSTEM_STACK;
  const key = value as keyof typeof LOADERS;
  return `${LOADERS[key].style.fontFamily}, ${fallbackStack(value)}`;
}

export { FONT_CATALOG, FONT_KEYS };

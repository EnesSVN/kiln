import type { Tokens } from "./types";

/**
 * Theme presets.
 *
 * Most users will pick a preset and move on — so all four must look
 * finished on their own, not like a "starting point". A preset changes
 * ONLY the tokens; it does not touch the nodes.
 */
export type Preset = { id: string; label: string; tokens: Tokens };

/**
 * The type scale follows the 1.25 ratio in docs/DESIGN.md:
 *   h3 = body × 1.25      h2 = body × 1.25³      h1 = body × 1.25⁶
 *
 * h1 is one step bigger: docs/DESIGN.md · Decisions "headings are generous
 * in size". The step indexes are the same in every preset; themes differ by
 * body size, colour, font and density — not by the rhythm of the scale.
 */

export const PRESETS: Preset[] = [
  {
    id: "plain",
    label: "Sade",
    tokens: {
      colors: {
        bg: "#ffffff",
        fg: "#14181d",
        muted: "#5c6672",
        primary: "#14181d",
        primaryFg: "#ffffff",
        border: "#e4e8ec",
      },
      font: { heading: "inter", body: "inter" },
      scale: { h1: 65, h2: 33, h3: 21, body: 17 },
      radius: 8,
      spacing: "normal",
    },
  },
  {
    id: "warm",
    label: "Sıcak",
    tokens: {
      colors: {
        bg: "#fdfaf6",
        fg: "#241c15",
        muted: "#6d5d4e",
        primary: "#c2410c",
        primaryFg: "#ffffff",
        border: "#e9ddd0",
      },
      font: { heading: "sourceSerif", body: "figtree" },
      scale: { h1: 65, h2: 33, h3: 21, body: 17 },
      radius: 14,
      spacing: "wide",
    },
  },
  {
    id: "dark",
    label: "Koyu",
    tokens: {
      colors: {
        bg: "#0e1116",
        fg: "#f2f5f8",
        muted: "#98a3b0",
        primary: "#5b9cff",
        primaryFg: "#0e1116",
        border: "#242c36",
      },
      font: { heading: "spaceGrotesk", body: "inter" },
      scale: { h1: 61, h2: 31, h3: 20, body: 16 },
      radius: 10,
      spacing: "normal",
    },
  },
  {
    id: "corporate",
    label: "Kurumsal",
    tokens: {
      colors: {
        bg: "#ffffff",
        fg: "#0f1f33",
        muted: "#54677f",
        primary: "#12467f",
        primaryFg: "#ffffff",
        border: "#dbe3ec",
      },
      font: { heading: "manrope", body: "dmSans" },
      scale: { h1: 61, h2: 31, h3: 20, body: 16 },
      radius: 4,
      spacing: "compact",
    },
  },
];

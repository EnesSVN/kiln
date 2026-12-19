import type { CSSProperties } from "react";
import type { Appearance } from "./types";

/**
 * Turns a block's "Appearance" settings into HTML attributes.
 *
 * Blocks read colour, corners, text size and width from CSS variables
 * (var(--c-bg), var(--radius), var(--fs-h2)...). So the block itself needs
 * no changes: overriding the variables locally on an element that wraps the
 * block is enough, and everything inside follows. The wrapper is drawn with
 * `display: contents`, so it creates no box on the page; a sticky menu and
 * fixed buttons keep working as before.
 *
 * Presets (surface, accent, inverted background; centred alignment; text
 * scale) work through attribute selectors in tokens.css, because their
 * colours are computed from the theme. Custom values (your own background
 * colour, corners, width) are written as inline variables.
 *
 * Returns null when nothing is set: the block is not wrapped and the page
 * stays exactly as it was.
 *
 * The studio preview, the editor canvas and the downloaded project (Next
 * and Astro) all use the same function.
 */

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/** Values go into an inline style: anything that is not a number or is out of range is dropped. */
function clampNumber(v: unknown, min: number, max: number): number | undefined {
  if (typeof v !== "number" || !Number.isFinite(v)) return undefined;
  return Math.min(max, Math.max(min, Math.round(v)));
}

function rgb(hex: string): [number, number, number] {
  let h = hex.slice(1);
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

/** Mixes `ratio` of colour `a` into `b`. */
function mix(a: string, b: string, ratio: number): string {
  const A = rgb(a);
  const B = rgb(b);
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(B[i] + (A[i] - B[i]) * ratio)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

function isDark(hex: string): boolean {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.2;
}

/**
 * A background colour of your own choosing. The text colour is the theme's
 * light or dark colour (whichever is readable); muted text, card surface
 * and border are computed from the background.
 */
function customBackground(hex: string): Record<string, string> {
  const dark = isDark(hex);
  const ink = dark ? "#ffffff" : "#000000";
  return {
    "--c-bg": hex,
    "--c-fg": dark ? "var(--t-light)" : "var(--t-dark)",
    "--c-muted": mix(ink, hex, dark ? 0.72 : 0.6),
    "--c-surface": mix(ink, hex, dark ? 0.08 : 0.04),
    "--c-border": mix(ink, hex, 0.18),
    "--c-field": mix(ink, hex, 0.5),
  };
}

export const PRESET_BACKGROUNDS = ["surface", "accent", "inverted"] as const;

export type AppearanceAttributes = {
  "data-appearance": "";
  "data-bg"?: string;
  "data-align"?: string;
  "data-text-scale"?: "";
  style: CSSProperties & Record<`--${string}`, string>;
};

export function appearanceAttributes(a: Appearance | undefined | null): AppearanceAttributes | null {
  if (!a || typeof a !== "object") return null;
  const style: Record<string, string> = { display: "contents" };
  const out: AppearanceAttributes = { "data-appearance": "", style: style as AppearanceAttributes["style"] };
  let empty = true;

  const bg = a.background;
  if (typeof bg === "string" && (PRESET_BACKGROUNDS as readonly string[]).includes(bg)) {
    out["data-bg"] = bg;
    empty = false;
  } else if (typeof bg === "string" && HEX.test(bg)) {
    Object.assign(style, customBackground(bg));
    empty = false;
  }

  if (a.align === "center" || a.align === "right") {
    out["data-align"] = a.align;
    empty = false;
  }

  const radius = clampNumber(a.radius, 0, 64);
  if (radius !== undefined) {
    style["--radius"] = `${radius}px`;
    empty = false;
  }

  const textScale = clampNumber(a.textScale, 50, 200);
  if (textScale !== undefined && textScale !== 100) {
    out["data-text-scale"] = "";
    style["--text-scale"] = String(textScale / 100);
    empty = false;
  }

  // 0 = full width (edge to edge).
  const width = clampNumber(a.width, 0, 2400);
  if (width !== undefined) {
    style["--content-width"] = width === 0 ? "100%" : `${Math.max(320, width)}px`;
    empty = false;
  }

  return empty ? null : out;
}

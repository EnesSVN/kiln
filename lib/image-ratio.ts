/**
 * Image ratios a block can offer. The classes are written out in full so
 * Tailwind finds them in the source; a value that is not on the list falls
 * back to the block's own default.
 */

export type ImageRatio = "16/9" | "3/2" | "4/3" | "1/1" | "4/5" | "3/4";

const RATIOS: Record<ImageRatio, { className: string; w: number; h: number }> = {
  "16/9": { className: "aspect-[16/9]", w: 16, h: 9 },
  "3/2": { className: "aspect-[3/2]", w: 3, h: 2 },
  "4/3": { className: "aspect-[4/3]", w: 4, h: 3 },
  "1/1": { className: "aspect-square", w: 1, h: 1 },
  "4/5": { className: "aspect-[4/5]", w: 4, h: 5 },
  "3/4": { className: "aspect-[3/4]", w: 3, h: 4 },
};

function pick(ratio: unknown, fallback: ImageRatio) {
  return typeof ratio === "string" && ratio in RATIOS ? RATIOS[ratio as ImageRatio] : RATIOS[fallback];
}

/** The aspect-ratio class for the chosen ratio. */
export function ratioClass(ratio: unknown, fallback: ImageRatio): string {
  return pick(ratio, fallback).className;
}

/** width/height attributes for that ratio at the given width (they reserve the space before the image loads). */
export function ratioSize(ratio: unknown, fallback: ImageRatio, width: number): { width: number; height: number } {
  const r = pick(ratio, fallback);
  return { width, height: Math.round((width * r.h) / r.w) };
}

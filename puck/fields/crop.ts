/**
 * The crop frame's maths — pure functions, no DOM.
 *
 * The frame is kept as fractions of the image (0–1): the same box however
 * many pixels the on-screen preview is, converted to real pixels when
 * cropping. The ratio, though, is a PIXEL ratio (like 16:9); it is
 * corrected with the image's own aspect ratio when converted to fractions.
 *
 * DOES NOT GO INTO THE ZIP (puck/ belongs to the studio).
 */

export type Box = { x: number; y: number; w: number; h: number };
export type Corner = "nw" | "ne" | "sw" | "se";
export type Size = { w: number; h: number };

/** The frame's smallest side (5 percent of the image). */
export const MIN_SIZE = 0.05;

/** Ratio options; null is free. */
export const RATIOS: { name: string; aspectRatio: number | null }[] = [
  { name: "free", aspectRatio: null },
  { name: "1:1", aspectRatio: 1 },
  { name: "4:3", aspectRatio: 4 / 3 },
  { name: "3:2", aspectRatio: 3 / 2 },
  { name: "16:9", aspectRatio: 16 / 9 },
  { name: "3:4", aspectRatio: 3 / 4 },
];

const clampPercent = (n: number, alt: number, max: number) => Math.min(max, Math.max(alt, n));

/** Converts a pixel ratio to a fraction ratio (w/h). */
function fractionRatio(aspectRatio: number, size: Size): number {
  return (aspectRatio * size.h) / size.w;
}

/** The whole image. */
export const FULL: Box = { x: 0, y: 0, w: 1, h: 1 };

/** The largest centred frame that fits the requested ratio. The whole image if there is no ratio. */
export function ratioBox(aspectRatio: number | null, size: Size): Box {
  if (!aspectRatio) return { ...FULL };
  const r = fractionRatio(aspectRatio, size);
  const w = r >= 1 ? 1 : r;
  const h = r >= 1 ? 1 / r : 1;
  return { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
}

/**
 * Brings an existing frame to a new ratio: its centre stays in place, its
 * area is kept as far as possible, and it does not go outside the image.
 */
export function fitToRatio(k: Box, aspectRatio: number | null, size: Size): Box {
  if (!aspectRatio) return k;
  const r = fractionRatio(aspectRatio, size);
  const field = k.w * k.h;
  let w = Math.sqrt(field * r);
  let h = w / r;
  // If it is larger than the image, shrink it until it fits.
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

/** Moves the frame; it does not go outside the image. */
export function isRename(k: Box, dx: number, dy: number): Box {
  return { ...k, x: clampPercent(k.x + dx, 0, 1 - k.w), y: clampPercent(k.y + dy, 0, 1 - k.h) };
}

/**
 * Resizes from a corner: the opposite corner stays in place. If a ratio is
 * given, the height follows the width; if it does not fit the image, both
 * shrink together.
 */
export function resizeBox(k: Box, radius: Corner, dx: number, dy: number, aspectRatio: number | null, size: Size): Box {
  const west = radius === "nw" || radius === "sw";
  const north = radius === "nw" || radius === "ne";
  // The fixed (opposite) corner.
  const ax = west ? k.x + k.w : k.x;
  const anchorY = north ? k.y + k.h : k.y;
  // The new place of the dragged corner.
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

/** The frame's real pixel counterpart (integers, at least 1). */
export function pixelBox(k: Box, size: Size): { sx: number; sy: number; sw: number; sh: number } {
  const sx = Math.round(clampPercent(k.x, 0, 1) * size.w);
  const sy = Math.round(clampPercent(k.y, 0, 1) * size.h);
  const sw = Math.max(1, Math.min(size.w - sx, Math.round(k.w * size.w)));
  const sh = Math.max(1, Math.min(size.h - sy, Math.round(k.h * size.h)));
  return { sx, sy, sw, sh };
}

/** Is the frame the whole image (nothing to crop)? */
export function isFull(k: Box): boolean {
  const e = 0.001;
  return k.x < e && k.y < e && k.w > 1 - e && k.h > 1 - e;
}

/**
 * Can it be cropped: only uploaded, embedded pixel images. Cropping an SVG
 * would turn it into pixels; an animated GIF would drop to a single frame;
 * an image linked by address lives on another site, so the browser does
 * not let us read its pixels.
 */
export function isCroppable(src: string | undefined): boolean {
  return !!src && /^data:image\/(png|jpe?g|webp|avif|bmp)[;,]/i.test(src);
}

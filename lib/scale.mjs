/**
 * Spacing scale — the single source of truth.
 *
 * Why .mjs: the blocks (lib/responsive.ts) and the Kiln exporter (plain
 * JS) both use this scale. Keeping one copy means the classes the site
 * renders and the classes the exporter safelists can never drift apart.
 *
 * Keys are pixels, values are Tailwind steps: 16 → "4" → p-4.
 */

/** @type {Readonly<Record<number, string>>} */
export const SCALE = Object.freeze({
  0: "0",
  4: "1",
  8: "2",
  12: "3",
  16: "4",
  24: "6",
  32: "8",
  48: "12",
  64: "16",
  96: "24",
});

/** @type {readonly number[]} */
export const STEPS = Object.freeze(Object.keys(SCALE).map(Number));

/**
 * Snaps an off-scale value to the nearest step.
 *
 * Rounding silently is dangerous: write `padding: 20` in hand-edited JSON
 * and it drops to 16 without you ever noticing. The caller prints the
 * warning (lib/responsive.ts does so in development).
 *
 * @param {number} v
 * @returns {number}
 */
export function nearestStep(v) {
  if (SCALE[v] !== undefined) return v;
  return STEPS.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
}

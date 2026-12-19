/**
 * Blocks that render an inline script: the three headers (mobile menu),
 * the countdown and the before/after slider. Where they are drawn on the
 * client (the editor canvas, the live preview) these scripts don't run
 * and React only gave a "script tag" warning; these blocks get
 * clientRender and the script is not rendered at all.
 */
export function hasClientScript(type: string): boolean {
  return type.startsWith("Header") || type === "Countdown" || type === "BeforeAfter";
}

import type { Animation } from "./types";

/**
 * Staggered entrance for lists of cards/rows.
 *
 * Gives each item its own --delay. With the scroll trigger, visibility
 * comes from <Reveal>: the `[data-visible] [data-anim]` rule reveals the
 * items inside. With the "on page load" trigger, each item runs its own CSS
 * animation. No extra JS.
 */
export function staggerProps(
  anim: Animation | undefined,
  index: number,
): { "data-anim"?: string; "data-trigger"?: string; style?: React.CSSProperties } {
  if (!anim || anim.type === "none") return {};

  return {
    "data-anim": anim.type,
    /*
      With the "on page load" trigger, the item must open with its own CSS
      animation. Before, the item only carried data-anim: .js [data-anim] hid
      it, and the only rule that revealed it, [data-visible] [data-anim], never
      applied on load (data-visible only comes from the scroll observer).
      Cards, FAQs and prices stayed invisible on the live site.
      The attribute is deliberately ABSENT for the scroll trigger: items are
      not observed one by one; when the <Reveal> above becomes visible they
      all open together, in order.
    */
    ...(anim.trigger === "load" ? { "data-trigger": "load" } : {}),
    style: {
      "--d": `${anim.duration}ms`,
      "--delay": `${anim.delay + index * anim.stagger}ms`,
    } as React.CSSProperties,
  };
}

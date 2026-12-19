/**
 * The single source of the design decisions.
 *
 * The blocks look consistent because of this file, not the architecture.
 * When writing a block, do not invent sizes — take them from here. If a
 * decision changes, change it here.
 *
 * NO hard-coded colors/sizes: everything reads the token variables.
 */

/** Grid: maximum content width 1200px. */
export const container = "mx-auto w-full max-w-[var(--content-width,1200px)]";

/** Typography: heading weight 600, line height 1.15. */
export const heading =
  "font-[family-name:var(--font-heading)] font-semibold leading-[1.15] tracking-tight text-[color:var(--c-fg)]";

/** Body: weight 400, line height 1.6, at most 65ch. */

/**
 * Buttons: ONLY two variants, there is no third.
 * Height 44px — touch target.
 */
const btnBase =
  "inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius)] px-6 text-[length:var(--fs-body)] font-medium transition-opacity";

export const btnPrimary = `${btnBase} bg-[var(--c-primary)] text-[color:var(--c-primary-fg)] hover:opacity-90`;

export const btnSecondary = `${btnBase} border border-[var(--c-border)] bg-transparent text-[color:var(--c-fg)] hover:border-[var(--c-fg)]`;

/**
 * Card surface — NO BORDER.
 *
 * The separation comes from a tone 3% off the background, not a line. No
 * shadow either: cards do not "lift" off the page, they just stand apart
 * from the background.
 */
export const surface = "rounded-[var(--radius)] bg-[var(--c-surface)]";

/**
 * Image frame — no border, no padding.
 * The image sits flush against the edge of its box.
 */
export const frame = "overflow-hidden rounded-[var(--radius)]";

/** Images: always object-fit cover. The ratio is set where it is used. */
export const image = "w-full object-cover";

/**
 * Link: same size as body text, turns to the accent color.
 * 44px touch target — at 375px the nav links were 23px tall and easy to
 * miss with a finger.
 */
export const navLink =
  "inline-flex min-h-[44px] items-center text-[length:var(--fs-body)] text-[color:var(--c-muted)] transition-colors hover:text-[color:var(--c-primary)]";

/** Logo link — heading style + touch target. */
export const logoLink = `${heading} inline-flex min-h-[44px] items-center text-[length:var(--fs-h3)]`;

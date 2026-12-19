import { fontStack } from "./fonts";
import { tokenCss, tokenVars } from "./tokens-core.mjs";
import type { Tokens } from "./types";

/**
 * Token → CSS (the React side).
 *
 * The maths is in lib/tokens-core.mjs; the export script uses the same
 * file. The difference: the studio maps the font variables to the family
 * names next/font generates and renders them, the export does not — in the
 * output that is next/font's job.
 *
 * We return text, NOT an inline style: padding changes by breakpoint and
 * @media cannot be written in an inline style.
 */
export function tokensToCss(t: Tokens, selector = ":root"): string {
  return tokenCss(t, selector, { resolveFont: fontStack });
}


/**
 * Token maths — plain JS, no types.
 *
 * Why .mjs: this logic is used both by the studio (TS, /preview, canvas)
 * and the export script (Node, no browser). Without a single copy, the
 * site in the preview and the downloaded site would drift apart silently.
 *
 * Does NOT go into the output repo (there the tokens are compiled into
 * app/tokens.css).
 */

/**
 * The only accepted format for theme colours: #rgb or #rrggbb.
 *
 * The schema (lib/schema.ts), the theme panel and the export use the same
 * pattern. Why so narrow: colour values go into CSS, SVG and generated TS
 * code. "white", rgb() or a half-typed "#fffff" either crashes one of them
 * or carries unescaped text.
 */
export const COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/** Can the value be used as a theme colour? */
export function validColor(value) {
  return typeof value === "string" && COLOR_PATTERN.test(value);
}

/**
 * Hex parsing. Accepts #rgb and #rrggbb, returns null for any other format.
 */
function parseHex(value) {
  if (typeof value !== "string") return null;
  let h = value.trim().replace(/^#/, "");
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

/**
 * Mixes `ratio` of colour `a` into `b` and returns a plain hex.
 *
 * Why not CSS color-mix(): color-mix needs Chrome 111+/Safari 16.2+, and
 * where it is unsupported the variable is never defined — the card
 * background disappeared, and with no border either the cards stayed
 * invisible. Doing the maths here sends a plain `#f8f8f9` to the output: it
 * works in every browser and needs no @supports fallback.
 *
 * For a colour that cannot be parsed, `b` is returned as is (surface =
 * background).
 */
export function mixHex(a, b, ratio) {
  const A = parseHex(a);
  const B = parseHex(b);
  if (!A || !B) return b;

  const channel = (i) =>
    Math.round(B[i] + (A[i] - B[i]) * ratio)
      .toString(16)
      .padStart(2, "0");

  return `#${channel(0)}${channel(1)}${channel(2)}`;
}

/**
 * Is the background dark? An sRGB relative luminance threshold.
 *
 * Returns false (a light background) for a colour that cannot be parsed.
 * parseHex(...).map used to be called here: typing half a value into the
 * bg box crashed the canvas with null.map, and since the broken value was
 * saved, the editor stayed on a white screen on every open.
 */
export function isDark(hex) {
  const rgb = parseHex(hex);
  if (!rgb) return false;
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.2;
}

/**
 * Fluid heading scale. The token holds a single number, but that number
 * is the UPPER LIMIT; on a small screen the heading shrinks
 * proportionally. It reaches the upper limit at ~1024px.
 */
export function fluid(px, floor = 0.62) {
  const min = Math.round(px * floor);
  const vw = Number((px / 10.24).toFixed(2));
  return `clamp(${min}px, ${vw}vw, ${px}px)`;
}

/**
 * The density table.
 *
 * space / spaceLg : the blocks' INNER rhythm (between heading and
 * paragraph, between columns)
 *
 * The spacing between sections (2 × section) must be CLEARLY larger than
 * the spacing inside a block (spaceLg) — docs/DESIGN.md · Decisions. The
 * ratio is kept at 2× on mobile and 4×+ on desktop.
 * section / band  : the blocks' OUTER padding, per breakpoint
 *
 * There are two paddings because one value does not work: the 96px that
 * suits a hero makes a header huge. "section" is for content sections,
 * "band" for thin strips like the header.
 *
 * The section/band values are rendered as CSS variables (not Tailwind
 * classes), so they are not limited to the steps in lib/scale.mjs — we can
 * use 128 for Spacious at lg.
 *
 * The ratio (2 × section ÷ spaceLg) grows in order at every breakpoint:
 * Compact < Normal < Spacious. Normal and Spacious used to use the same
 * 96px at lg, so on desktop Spacious did nothing.
 */
export const DENSITY = {
  compact: {
    space: 10,
    spaceLg: 24,
    section: { base: 24, md: 48, lg: 64 },
    band: { base: 8, md: 16 },
  },
  normal: {
    space: 16,
    spaceLg: 32,
    section: { base: 40, md: 72, lg: 96 },
    band: { base: 16, md: 24 },
  },
  wide: {
    space: 24,
    spaceLg: 40,
    section: { base: 56, md: 96, lg: 128 },
    band: { base: 24, md: 32 },
  },
};

/** Tailwind breakpoints — the media queries must match these. */
const BREAKPOINTS = { md: 768, lg: 1024 };

export function densityOf(value) {
  return DENSITY[value] ?? DENSITY.normal;
}

/**
 * Tokens -> a map of CSS variable names/values.
 *
 * If resolveFont is given, the font variables are rendered too (studio:
 * turned into the family names next/font generates). If not, the font
 * variables are SKIPPED — in the output repo next/font defines them on
 * <html> itself, and if we rendered them here too the two would clash.
 */
export function tokenVars(tokens, { resolveFont } = {}) {
  const d = densityOf(tokens.spacing);

  const vars = {
    "--c-bg": tokens.colors.bg,
    "--c-fg": tokens.colors.fg,
    "--c-muted": tokens.colors.muted,
    "--c-primary": tokens.colors.primary,
    "--c-primary-fg": tokens.colors.primaryFg,
    "--c-border": tokens.colors.border,

    // Card surface: a deviation from the background (docs/DESIGN.md · Decisions).
    // We mix in the text colour, not a fixed black/white — so it darkens
    // slightly on a light theme and lightens slightly on a dark theme. The
    // result is a plain hex; the studio and the export call the same function,
    // so the preview and the downloaded site are exactly the same.
    //
    // The ratio is higher on a DARK THEME. 3% is visible on a light background,
    // but the eye cannot tell it on a dark one: the difference between two
    // near-black colours is perceived much less for the same percentage. On a
    // dark theme the contact form's fields did not stand out from the page.
    "--c-surface": mixHex(tokens.colors.fg, tokens.colors.bg, isDark(tokens.colors.bg) ? 0.08 : 0.03),

    // The border of form fields: the surface alone does not say "type here".
    // Independent of the theme border, visible at both ends.
    //
    // Ratio 0.5: WCAG 1.4.11 asks 3:1 for a UI component boundary. At 0.22 the
    // lowest of the four themes was 1.58 — half the requirement. 0.5 lifts all
    // four to 3.2 and above (lowest: warm 3.23).
    "--c-field": mixHex(tokens.colors.fg, tokens.colors.bg, 0.5),
  };

  if (resolveFont) {
    vars["--font-heading"] = resolveFont(tokens.font.heading);
    vars["--font-body"] = resolveFont(tokens.font.body);
  }

  // All four steps are fluid.
  //
  // At first only h1 and h2 were fluid, h3 and body were fixed. Result: at
  // 375px h2 dropped to its lower limit while h3 stayed put, and the two
  // became almost equal (h2/h3 = 1.14). A section heading could not be told
  // from a card heading.
  //
  // The lower-limit factors are separate per step: h1 shrinks the most
  // (0.62), h2 in the middle (0.85), h3 and body by the same factor (0.94) —
  // so the 1.25 ratio between them is kept at every width. In all four
  // presets h2/h3 >= 1.37 at 375px.
  vars["--fs-h1"] = fluid(tokens.scale.h1);
  vars["--fs-h2"] = fluid(tokens.scale.h2, 0.85);
  vars["--fs-h3"] = fluid(tokens.scale.h3, 0.94);
  vars["--fs-body"] = fluid(tokens.scale.body, 0.94);

  // The theme's light and dark ends: when a block picks its own background
  // colour, its text takes whichever of these is readable (lib/appearance.ts).
  const bgDark = isDark(tokens.colors.bg);
  vars["--t-light"] = bgDark ? tokens.colors.fg : tokens.colors.bg;
  vars["--t-dark"] = bgDark ? tokens.colors.bg : tokens.colors.fg;

  vars["--radius"] = `${tokens.radius}px`;
  vars["--space"] = `${d.space}px`;
  vars["--space-lg"] = `${d.spaceLg}px`;

  // The default padding from the theme (if the block gave no padding of its own).
  vars["--pad-section"] = `${d.section.base}px`;
  vars["--pad-band"] = `${d.band.base}px`;

  return vars;
}

/**
 * All the tokens as CSS text — media queries included.
 *
 * Why not an inline style: padding changes by breakpoint and @media cannot
 * be written in an inline style. The same text is used in the studio
 * preview, the Puck canvas and the output's app/tokens.css.
 */
export function tokenCss(tokens, selector = ":root", options = {}) {
  const d = densityOf(tokens.spacing);
  const vars = { ...tokenVars(tokens, options), ...(options.extraVars ?? {}) };

  const block = (entries, indent = "  ") =>
    Object.entries(entries)
      .map(([k, v]) => `${indent}${k}: ${v};`)
      .join("\n");

  const out = [`${selector} {`, block(vars), "}"];

  const md = {};
  if (d.section.md !== undefined) md["--pad-section"] = `${d.section.md}px`;
  if (d.band.md !== undefined) md["--pad-band"] = `${d.band.md}px`;
  if (Object.keys(md).length) {
    out.push(
      "",
      `@media (min-width: ${BREAKPOINTS.md}px) {`,
      `  ${selector} {`,
      block(md, "    "),
      "  }",
      "}",
    );
  }

  const lg = {};
  if (d.section.lg !== undefined) lg["--pad-section"] = `${d.section.lg}px`;
  if (d.band.lg !== undefined) lg["--pad-band"] = `${d.band.lg}px`;
  if (Object.keys(lg).length) {
    out.push(
      "",
      `@media (min-width: ${BREAKPOINTS.lg}px) {`,
      `  ${selector} {`,
      block(lg, "    "),
      "  }",
      "}",
    );
  }

  out.push("", appearanceCss(tokens));

  return out.join("\n") + "\n";
}

/**
 * A background's colour set: text, secondary text, card surface, border.
 * The ratios follow the same logic as in tokenVars (on a dark background
 * the surface difference is larger, otherwise the eye cannot tell).
 */
function backgroundSet(bg, fg, extras = {}) {
  return {
    "--c-bg": bg,
    "--c-fg": fg,
    "--c-muted": mixHex(fg, bg, 0.7),
    "--c-surface": mixHex(fg, bg, isDark(bg) ? 0.08 : 0.04),
    "--c-border": mixHex(fg, bg, 0.18),
    "--c-field": mixHex(fg, bg, 0.5),
    ...extras,
  };
}

/**
 * The presets of the blocks' "Appearance" settings (lib/appearance.ts).
 *
 * The element wrapping the block carries data-bg / data-align /
 * data-text-scale; the rules here override the theme variables locally on
 * that element, and since the block reads the same variables inside, it
 * changes by itself.
 *
 * Why the text scale is here: --fs-h1 is computed at :root and inherited
 * as is. Changing only --text-scale on the wrapper is not enough; the
 * sizes have to be computed again on the element that sees --text-scale.
 */
export function appearanceCss(tokens) {
  const c = tokens.colors;
  const surface = mixHex(c.fg, c.bg, isDark(c.bg) ? 0.08 : 0.03);
  const rule = (selector, values) =>
    `${selector} {\n${Object.entries(values)
      .map(([k, v]) => `  ${k}: ${v};`)
      .join("\n")}\n}`;
  const scale = (px, alt) => `calc(${fluid(px, alt)} * var(--text-scale, 1))`;

  return [
    rule('[data-bg="surface"]', {
      ...backgroundSet(surface, c.fg),
      "--c-muted": c.muted,
    }),
    rule('[data-bg="accent"]', backgroundSet(c.primary, c.primaryFg, {
      "--c-primary": c.primaryFg,
      "--c-primary-fg": c.primary,
    })),
    rule('[data-bg="inverted"]', backgroundSet(c.fg, c.bg)),
    rule("[data-text-scale]", {
      "--fs-h1": scale(tokens.scale.h1),
      "--fs-h2": scale(tokens.scale.h2, 0.85),
      "--fs-h3": scale(tokens.scale.h3, 0.94),
      "--fs-body": scale(tokens.scale.body, 0.94),
    }),
    // A larger text size or a narrower width can make one long word wider
    // than its column (a 390px phone, or the text half of a split hero):
    // let it break instead of running under the image or off the screen.
    // "anywhere" and not "break-word": only "anywhere" lowers the word's
    // minimum width, so a grid column or flex item can shrink around it.
    "[data-appearance] :where(h1, h2, h3, h4, p, li) { overflow-wrap: anywhere; hyphens: auto; }",
    "[data-appearance] :where(.grid > *) { min-width: 0; }",
    '[data-align="center"] { text-align: center; }',
    '[data-align="center"] :where(p, h1, h2, h3, h4, ul, ol) { margin-inline: auto; }',
    '[data-align="center"] :where(.items-start) { align-items: center; }',
    '[data-align="center"] :where(.justify-start, .flex-wrap) { justify-content: center; }',
    '[data-align="center"] [data-icon] { margin-inline: auto; }',
    '[data-align="right"] { text-align: right; }',
    '[data-align="right"] :where(p, h1, h2, h3, h4, ul, ol) { margin-left: auto; }',
    '[data-align="right"] :where(.items-start) { align-items: flex-end; }',
    '[data-align="right"] :where(.justify-start, .flex-wrap) { justify-content: flex-end; }',
    '[data-align="right"] [data-icon] { margin-left: auto; }',
    // The full-width hero fades its scrim out to the right, behind
    // left-aligned text. With the text centred or on the right, the
    // fade follows it.
    '@media (min-width: 48rem) { [data-align="center"] [data-scrim] { mask-image: radial-gradient(ellipse at center, #000 45%, transparent 90%); } [data-align="right"] [data-scrim] { mask-image: linear-gradient(to left, #000 35%, transparent 95%); } }',
  ].join("\n");
}

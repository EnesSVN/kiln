import { logoLink } from "./styles";
import type { Image } from "./types";

/**
 * The logo of the menu blocks: an image, text, or both.
 *
 * Without an image it is text only, as before. With an image the text is
 * hidden by default (logos usually carry the name already), but if the
 * image has no alt text the name is read as its alt: a screen reader still
 * hears the site's name.
 *
 * The logo's proportions are unknown (wide, square, icon...). So only its
 * height is set; the width follows the image's own ratio. It sits at the
 * very top of the page, so there is NO lazy loading (the exception to
 * CLAUDE.md rule 7).
 */

export type LogoProps = {
  logo?: string;
  logoImage?: Image;
  /** Height of the logo image in pixels. 32 if not set. */
  logoHeight?: number;
  /** Whether the text is shown as well when there is an image. */
  logoText?: boolean;
};

/** The logo is drawn if there is an image or text. */
export function hasLogo({ logo, logoImage }: LogoProps): boolean {
  return Boolean(logo || logoImage?.src);
}

export function LogoContent({ logo, logoImage, logoHeight, logoText }: LogoProps) {
  if (!logoImage?.src) return <>{logo}</>;
  const h = typeof logoHeight === "number" && Number.isFinite(logoHeight)
    ? Math.min(160, Math.max(16, Math.round(logoHeight)))
    : 32;
  const srcSet = logoImage.sources?.length
    ? logoImage.sources.map((s) => `${s.src} ${s.w}w`).join(", ")
    : undefined;
  const withText = Boolean(logoText && logo);
  return (
    // min-w-0 all the way down: on a narrow phone a wide logo next to its
    // name shrinks (the name keeps its words whole), instead of pushing the
    // menu button off the screen.
    <span className="inline-flex min-w-0 items-center gap-[var(--space)]">
      <img
        src={logoImage.src}
        srcSet={srcSet}
        sizes={srcSet ? `${h * 6}px` : undefined}
        // If the text is shown too, the image is decorative: the name is not read twice.
        // In the editor `logo` can be an inline-editing element, not text;
        // only a plain string can be an alt.
        alt={withText ? "" : logoImage.alt || (typeof logo === "string" ? logo : "")}
        decoding="async"
        // On a phone a tall logo would make the header a big empty band, so
        // the height is capped by the screen width as well.
        style={{ height: `min(${h}px, 16vw)` }}
        className={`block w-auto min-w-0 object-contain object-left ${withText ? "max-w-[min(40vw,480px)]" : "max-w-[min(60vw,640px)]"}`}
      />
      {withText ? <span>{logo}</span> : null}
    </span>
  );
}

/** The linked logo (left or centre of the menu). */
export function Logo({ href, ...props }: LogoProps & { href?: string }) {
  if (!hasLogo(props)) return null;
  return (
    <a href={(typeof href === "string" && href.trim()) || "/"} className={`${logoLink} min-w-0`}>
      <LogoContent {...props} />
    </a>
  );
}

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
    <span className="inline-flex items-center gap-[var(--space)]">
      <img
        src={logoImage.src}
        srcSet={srcSet}
        sizes={srcSet ? `${h * 6}px` : undefined}
        // If the text is shown too, the image is decorative: the name is not read twice.
        alt={withText ? "" : logoImage.alt || logo || ""}
        decoding="async"
        style={{ height: `${h}px` }}
        className="block w-auto max-w-[min(60vw,320px)] object-contain"
      />
      {withText ? <span>{logo}</span> : null}
    </span>
  );
}

/** The linked logo (left or centre of the menu). */
export function Logo({ href, ...props }: LogoProps & { href?: string }) {
  if (!hasLogo(props)) return null;
  return (
    <a href={(typeof href === "string" && href.trim()) || "/"} className={logoLink}>
      <LogoContent {...props} />
    </a>
  );
}

import { bt } from "./block-text";
import type { Image } from "./types";

/**
 * Image — enforces the image rules in one place: alt is required, lazy
 * loading is the default.
 *
 * When src is empty it draws a placeholder instead of a broken-image icon.
 * A newly added block has no address yet; the broken icon made it look as
 * if something had failed.
 *
 * width/height are REQUIRED. They are not the real pixel size but the ratio
 * the block imposes: CSS (aspect-*) does the layout, the attributes only
 * tell the browser "this box has this ratio". Without them the height was
 * zero until the image arrived and everything below jumped (CLS).
 */
/** The widest the block container gets (lib/styles.ts `container`). */
const CAP = 1200;

/**
 * `sizes` for the Gallery and Team grids: one column on phones, two from
 * 640, `columns` columns from 1024. The container stops at 1200 pixels, so on
 * wide screens the image width is a fixed pixel value. It used to say half
 * the screen on phones: the browser downloaded the small size, showed it at
 * full width, and the image came out blurry.
 */
export function gridSizes(columns: number): string {
  if (columns <= 2) return `(min-width: ${CAP}px) ${CAP / 2}px, (min-width: 640px) 50vw, 100vw`;
  return `(min-width: ${CAP}px) ${Math.round(CAP / columns)}px, (min-width: 1024px) ${Math.round(100 / columns)}vw, (min-width: 640px) 50vw, 100vw`;
}

/**
 * Turns the focal point into an object-position value. Returns undefined
 * for the centre (50/50) or an invalid value: the browser default is already
 * the centre, so no needless style is written to the output.
 */
export function focusPosition(focus?: Image["focus"]): string | undefined {
  if (!focus) return undefined;
  const x = Number(focus.x);
  const y = Number(focus.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return undefined;
  const round1 = (n: number) => Math.round(Math.min(100, Math.max(0, n)) * 10) / 10;
  const [ox, oy] = [round1(x), round1(y)];
  if (ox === 50 && oy === 50) return undefined;
  return `${ox}% ${oy}%`;
}

export function Media({
  image,
  className,
  width,
  height,
  sizes,
  eager = false,
  lang,
}: {
  image?: Image;
  className: string;
  /** The ratio the block imposes — e.g. 1600x900 for 16/9. */
  width: number;
  height: number;
  /**
   * The width the image takes up on the page. srcset only helps with it:
   * the browser uses it to decide which size to download. The block knows
   * its own layout, so the block supplies the value.
   */
  sizes?: string;
  /** For images visible on first load, such as the hero. */
  eager?: boolean;
  /** The site's language — for the placeholder text. */
  lang?: string;
}) {
  if (!image?.src) {
    /*
      The placeholder text comes from bt() — NOT from CSS.

      It used to be a CSS ::after keyed on :lang(). Two mechanisms gave two
      different answers depending on where the block was rendered. The text
      now has a single source: the lang passed to the blocks.

      NO role="img": an image without an address is not content, just a gap
      left while editing. There is nothing to announce to a screen reader.

      The text only shows in the studio: the downloaded site's globals.css
      hides it. Visitors see a plain box, not a "No image" label; the box
      stays so the layout does not shift.
    */
    return (
      <div
        aria-hidden="true"
        style={{ aspectRatio: `${width} / ${height}` }}
        className={`${className} kiln-img-empty grid place-items-center bg-[var(--c-surface)] text-[length:var(--fs-body)] text-[color:var(--c-muted)]`}
      >
        <span className="kiln-img-empty-text">{bt(lang, "noImage")}</span>
      </div>
    );
  }

  // Uploaded photos come in three sizes; images linked by URL or SVGs do
  // not — those keep the single-source behaviour.
  const srcSet = image.sources?.length
    ? image.sources.map((s) => `${s.src} ${s.w}w`).join(", ")
    : undefined;

  const focusPos = focusPosition(image.focus);

  return (
    <img
      src={image.src}
      srcSet={srcSet}
      sizes={srcSet ? (sizes ?? "100vw") : undefined}
      alt={image.alt}
      width={width}
      height={height}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
      className={className}
      style={focusPos ? { objectPosition: focusPos } : undefined}
    />
  );
}

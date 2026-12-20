import { staggerProps } from "@/lib/anim";
import { resp } from "@/lib/responsive";
import { Media, gridSizes } from "@/lib/Media";
import { Reveal } from "@/lib/Reveal";
import { type ImageRatio, ratioClass, ratioSize } from "@/lib/image-ratio";
import { container, frame, heading } from "@/lib/styles";
import type { Animation, Image, Responsive } from "@/lib/types";

export type TeamProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  members: { name: string; role?: string; bio?: string; image: Image }[];
  /** Number of columns on desktop. */
  columns?: 3 | 4;
  /** The portraits' shape. Square if not set. */
  imageRatio?: ImageRatio;
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** The site's language, passed in by Render. Used for built-in text. */
  lang?: string;
};

// Tailwind classes must be plain strings — they cannot be built from a template.
const COLS: Record<number, string> = {
  3: "sm:grid-cols-2 lg:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
};

/**
 * Team — square portrait, name, role and a short bio.
 *
 * The portrait sits on the plain background, not inside a card, so the
 * face comes first and no card surface gets in the way. One column on
 * mobile: two portraits side by side get too small to see faces.
 */
export function Team({
  anchorId,
  title,
  subtitle,
  members,
  columns = 4,
  imageRatio,
  padding,
  animation,
  lang,
}: TeamProps) {
  const size = ratioSize(imageRatio, "1/1", 600);
  // With no section title the card titles are h2, so the outline does not jump from h1 to h3.
  const CardHeading = title ? "h3" : "h2";

  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className={`${container} flex flex-col gap-[var(--space-lg)]`}>
        {title || subtitle ? (
          <div className="flex flex-col gap-[var(--space)]">
            {title ? (
              <h2 className={`${heading} text-[length:var(--fs-h2)] text-balance`}>{title}</h2>
            ) : null}
            {subtitle ? (
              <p className="whitespace-pre-line max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
                {subtitle}
              </p>
            ) : null}
          </div>
        ) : null}

        <ul className={`grid gap-[var(--space-lg)] ${COLS[columns] ?? COLS[4]}`}>
          {members.map((m, i) => (
            <li key={m.name + i} className="flex flex-col gap-[var(--space)]" {...staggerProps(animation, i)}>
              <div className={frame}>
                <Media
                  image={m.image}
                  lang={lang}
                  className={`${ratioClass(imageRatio, "1/1")} w-full object-cover`}
                  width={size.width}
                  height={size.height}
                  sizes={gridSizes(columns)}
                />
              </div>
              <div className="flex flex-col gap-1">
                {m.name ? (
                  <CardHeading className={`${heading} text-[length:var(--fs-h3)]`}>{m.name}</CardHeading>
                ) : null}
                {m.role ? (
                  <p className="text-[length:var(--fs-body)] text-[color:var(--c-primary)]">{m.role}</p>
                ) : null}
              </div>
              {m.bio ? (
                <p className="whitespace-pre-line leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">{m.bio}</p>
              ) : null}
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}

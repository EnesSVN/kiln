import { bt } from "@/lib/block-text";
import { Media } from "@/lib/Media";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { container, frame, heading } from "@/lib/styles";
import type { Animation, Image, Responsive } from "@/lib/types";

export type BeforeAfterProps = {
  /**
   * Section identity — the HTML id attribute. In-page anchor links
   * (#services) point here. When empty the attribute is not printed at all.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /** The image on the left. Both images should be shot from the same framing. */
  before: Image;
  after: Image;
  /** The label in the image's corner. When empty, "Before" / "After" in the site's language. */
  beforeLabel?: string;
  afterLabel?: string;
  /** Where the divider starts, as a percentage from the left. */
  start?: number;
  /** Image ratio. */
  ratio?: "16/9" | "4/3" | "1/1";
  /** The site's language; Render passes it. For fixed strings. */
  lang?: string;
  /** Where the page is drawn in the browser (the editor canvas), the slider script is left out. */
  clientRender?: boolean;
  /** When not given, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
};

// Tailwind classes must be plain text — they cannot be built with templates.
const RATIO = {
  "16/9": { classes: "aspect-[16/9]", w: 1600, h: 900 },
  "4/3": { classes: "aspect-[4/3]", w: 1600, h: 1200 },
  "1/1": { classes: "aspect-square", w: 1200, h: 1200 },
} as const;

/**
 * Runs once per page. Updates the divider position (--split) when the
 * slider is dragged. When the page is reopened, the slider value the
 * browser remembered is applied to the divider too.
 */
export const BEFORE_AFTER_SCRIPT = `(function(){
if(window.__kilnBeforeAfter)return;window.__kilnBeforeAfter=1;
var d=document;
function update(s){var box=s.closest("[data-kiln-before-after]");if(box)box.style.setProperty("--split",s.value+"%")}
d.addEventListener("input",function(e){var s=e.target;if(s&&s.matches&&s.matches("[data-kiln-before-after-slider]"))update(s)});
function updateAll(){d.querySelectorAll("[data-kiln-before-after-slider]").forEach(update)}
if(d.readyState==="loading")d.addEventListener("DOMContentLoaded",updateAll);else updateAll();
})();`;

/** The divider position is clamped to 0-100; if it is not a number, the middle. */
function position(start: unknown): number {
  const n = typeof start === "number" && Number.isFinite(start) ? start : 50;
  return Math.min(100, Math.max(0, Math.round(n)));
}

/**
 * Before-after — two images stacked, compared by dragging the divider between them.
 *
 * The divider is an invisible slider (input type="range"): usable with the
 * arrow keys on a keyboard, with a finger on touch screens, and with a screen
 * reader. The only thing connecting the slider to the image is a small inline
 * script; there is no client component (rule 6). With JavaScript off, the two
 * images show split at the starting position and the slider is hidden.
 *
 * The "before" image on top is not cut; only its right side is hidden with a
 * clipping path (clip-path): both images keep the same size and do not shift.
 */
export function BeforeAfter({
  anchorId,
  title,
  subtitle,
  before,
  after,
  beforeLabel,
  afterLabel,
  start,
  ratio = "4/3",
  lang,
  padding,
  animation,
  clientRender,
}: BeforeAfterProps) {
  const aspectRatio = RATIO[ratio] ?? RATIO["4/3"];
  const first = position(start);
  const label = "pointer-events-none absolute top-[calc(var(--space)/2)] rounded-[var(--radius)] bg-[var(--c-bg)] px-2 py-1 text-[length:var(--fs-body)] font-medium text-[color:var(--c-fg)]";
  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className={`${container} flex flex-col gap-[var(--space-lg)]`}>
        {title || subtitle ? (
          <div className="flex flex-col gap-[var(--space)]">
            {title ? <h2 className={`${heading} text-[length:var(--fs-h2)] text-balance`}>{title}</h2> : null}
            {subtitle ? (
              <p className="whitespace-pre-line max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
                {subtitle}
              </p>
            ) : null}
          </div>
        ) : null}

        <div
          data-kiln-before-after=""
          className={`${frame} relative ${aspectRatio.classes} select-none`}
          style={{ "--split": `${first}%` } as React.CSSProperties}
        >
          <Media
            image={after}
            className="absolute inset-0 h-full w-full object-cover"
            width={aspectRatio.w}
            height={aspectRatio.h}
            sizes="(min-width: 1200px) 1200px, 100vw"
            lang={lang}
          />
          <div className="absolute inset-0" style={{ clipPath: "inset(0 calc(100% - var(--split)) 0 0)" }}>
            <Media
              image={before}
              className="absolute inset-0 h-full w-full object-cover"
              width={aspectRatio.w}
              height={aspectRatio.h}
              sizes="(min-width: 1200px) 1200px, 100vw"
              lang={lang}
            />
          </div>
          <span className={`${label} left-[calc(var(--space)/2)]`}>{beforeLabel || bt(lang, "before")}</span>
          <span className={`${label} right-[calc(var(--space)/2)]`}>{afterLabel || bt(lang, "after")}</span>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-[var(--c-bg)]"
            style={{ left: "var(--split)" }}
          >
            <span className="absolute top-1/2 left-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--c-bg)] text-[color:var(--c-fg)]">
              <svg className="h-5 w-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M7 6l-4 4 4 4M13 6l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            defaultValue={first}
            aria-label={bt(lang, "compareSlider")}
            data-kiln-before-after-slider=""
            className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0 [@media(scripting:none)]:hidden"
          />
        </div>
      </Reveal>
      {clientRender ? null : <script dangerouslySetInnerHTML={{ __html: BEFORE_AFTER_SCRIPT }} />}
    </section>
  );
}

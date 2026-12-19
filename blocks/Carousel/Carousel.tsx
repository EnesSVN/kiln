"use client";

import useEmblaCarousel from "embla-carousel-react";
import { bt } from "@/lib/block-text";
import { useCallback, useEffect, useState } from "react";
import { resp } from "@/lib/responsive";
import { Media } from "@/lib/Media";
import { Reveal } from "@/lib/Reveal";
import { container, frame, heading } from "@/lib/styles";
import type { Animation, Image, Responsive } from "@/lib/types";

export type CarouselProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /** Slides are 16/9 (the same ratio as the hero image). */
  items: Image[];
  /** Autoplay — 0 turns it off, otherwise the interval in ms. */
  autoplayMs?: number;
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** The site's language, passed in by Render. Used for built-in text. */
  lang?: string;
};

/**
 * Carousel — the only client component in the project. Reveal and the
 * mobile menu are server components; their behaviour lives in inline scripts.
 *
 * Keyboard: left/right arrow keys. Autoplay is done by hand rather than
 * with the embla plugin, to avoid pulling in a second npm package. It stops
 * when the visitor interacts or when reduced motion is on, and waits while
 * the pointer is over it or focus is inside it.
 *
 * embla-carousel-react is a dependency ONLY because this block is used on
 * the page.
 */
export function Carousel({
  anchorId,
  title,
  subtitle,
  items,
  autoplayMs = 0,
  padding,
  animation,
  lang,
}: CarouselProps) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true, align: "start" });
  const [selected, setSelected] = useState(0);
  const [paused, setPaused] = useState(false);
  // Pointer over it or focus inside: autoplay waits and resumes on leave.
  const [hovering, setHovering] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setSelected(emblaApi.selectedScrollSnap());
    onSelect();
    emblaApi.on("select", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
    };
  }, [emblaApi]);

  // Autoplay: never starts when reduced motion is on.
  useEffect(() => {
    if (!emblaApi || !autoplayMs || paused || hovering || isFocused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const id = setInterval(() => emblaApi.scrollNext(), autoplayMs);
    return () => clearInterval(id);
  }, [emblaApi, autoplayMs, paused, hovering, isFocused]);

  const goTo = useCallback(
    (direction: -1 | 1) => {
      setPaused(true);
      if (direction === -1) emblaApi?.scrollPrev();
      else emblaApi?.scrollNext();
    },
    [emblaApi],
  );

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goTo(1);
      }
    },
    [goTo],
  );

  // In Puck's inline editing the title can arrive as a React element;
  // an empty or non-string title falls back to the generic name.
  const regionLabel =
    typeof title === "string" && title.trim() ? title : bt(lang, "imageCarousel");
  // Slides move with transform, so a live region on the sliding track never
  // announced anything. A separate, hidden announcement updates when the slide
  // changes; it stays empty while autoplay runs, since reading every slide
  // would flood a screen reader.
  const autoplaying = Boolean(autoplayMs) && !paused;
  const announcement = autoplaying
    ? ""
    : bt(lang, "slideOfTotal", { n: selected + 1, total: items.length });

  const okClass =
    "inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius)] bg-[var(--c-surface)] text-[color:var(--c-fg)] hover:opacity-80 disabled:opacity-40";

  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal
        anim={animation}
        className={`${container} flex flex-col gap-[var(--space-lg)]`}
      >
        {title || subtitle ? (
          <div className="flex flex-col gap-[var(--space)]">
            {title ? (
              <h2
                className={`${heading} text-[length:var(--fs-h2)] text-balance`}
              >
                {title}
              </h2>
            ) : null}
            {subtitle ? (
              <p className="whitespace-pre-line max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
                {subtitle}
              </p>
            ) : null}
          </div>
        ) : null}

        <div
          role="region"
          aria-roledescription={bt(lang, "carousel")}
          aria-label={regionLabel}
          tabIndex={0}
          onKeyDown={onKeyDown}
          onMouseEnter={() => setHovering(true)}
          onMouseLeave={() => setHovering(false)}
          onFocus={() => setIsFocused(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsFocused(false);
          }}
          className="flex flex-col gap-[var(--space)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--c-primary)]"
        >
          <div className={`${frame} w-full`} ref={emblaRef}>
            <div className="flex">
              {items.map((item, i) => (
                <div
                  key={item.src + i}
                  className="min-w-0 flex-[0_0_100%]"
                  role="group"
                  aria-roledescription={bt(lang, "slide")}
                  // "3 / 5" was read aloud as "three slash five": right
                  // numbers, no sentence. Going through the dictionary
                  // matches the site's language and says what is counted.
                  aria-label={bt(lang, "slideOfTotal", {
                    n: i + 1,
                    total: items.length,
                  })}
                >
                  {/* The first slide loads eagerly: embla moves slides sideways
                      with transform, so lazy images outside the viewport never
                      loaded and the first slide was blank on load. */}
                  <Media
                    image={item}
                    lang={lang}
                    eager={i === 0}
                    className="aspect-[16/9] w-full object-cover"
                    width={1600}
                    height={900}
                    sizes="(min-width: 1200px) 1200px, 100vw"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="sr-only" aria-live="polite" aria-atomic="true">
            {announcement}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-[var(--space)]">
            <div className="flex gap-[calc(var(--space)/2)]">
              <button
                type="button"
                className={okClass}
                onClick={() => goTo(-1)}
                aria-label={bt(lang, "prevSlide")}
              >
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <path
                    d="M12 4l-6 6 6 6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
              <button
                type="button"
                className={okClass}
                onClick={() => goTo(1)}
                aria-label={bt(lang, "nextSlide")}
              >
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <path
                    d="M8 4l6 6-6 6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>

            <div className="ml-auto flex flex-wrap items-center justify-end">
              {items.map((item, i) => (
                <button
                  key={`nokta-${item.src}-${i}`}
                  type="button"
                  onClick={() => {
                    setPaused(true);
                    emblaApi?.scrollTo(i);
                  }}
                  aria-label={bt(lang, "goToSlide", { n: i + 1 })}
                  aria-current={i === selected}
                  // The dot looks small but its touch target is 44px:
                  // the visible pill sits inside, the clickable area outside. An
                  // inactive dot uses the muted text colour: in the surface colour
                  // its contrast against the background was 1.06:1, so the dots were invisible.
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center"
                >
                  <span
                    aria-hidden="true"
                    className={`h-2.5 rounded-full transition-all ${
                      i === selected
                        ? "w-6 bg-[var(--c-primary)]"
                        : "w-2.5 bg-[var(--c-muted)]"
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

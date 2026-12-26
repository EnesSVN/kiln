@import "tailwindcss";
@import "./tokens.css";

/* ---------------------------------------------------------------------------
 * Spacing classes are read from content/site.json, so they never appear as
 * plain text in any source file. Tailwind's scanner cannot see them, so
 * they are listed here one by one.
 *
 * This list contains only the classes this page ACTUALLY uses. If you
 * change spacing values in site.json by hand, add the matching classes
 * here too.
 * ------------------------------------------------------------------------- */
{{sourceInline}}

body {
  background: var(--c-bg);
  color: var(--c-fg);
  font-family: var(--font-body);
  font-size: var(--fs-body);
}

/* ---------------------------------------------------------------------------
 * Animation: the transition is in CSS, the trigger is an IntersectionObserver
 * (see REVEAL_BOOTSTRAP in app/layout.tsx). No library.
 *
 * HIDING DEPENDS ON THE `.js` CLASS. An inline script in <head> adds this
 * class to <html>. If the script never runs (JS off, blocked by an
 * extension, rejected by CSP) nothing is hidden and the text shows as is.
 * Animation is decoration; content never depends on it.
 * ------------------------------------------------------------------------- */
.js [data-anim] {
  transition-property: opacity, transform, filter;
  transition-duration: var(--d, 500ms);
  transition-delay: var(--delay, 0ms);
  transition-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
}

.js [data-anim="fade"] {
  opacity: 0;
}
.js [data-anim="slide-up"] {
  opacity: 0;
  transform: translateY(24px);
}
.js [data-anim="slide-left"] {
  opacity: 0;
  transform: translateX(24px);
}
.js [data-anim="scale"] {
  opacity: 0;
  transform: scale(0.96);
}
.js [data-anim="blur"] {
  opacity: 0;
  filter: blur(8px);
}

/* When a Reveal becomes visible, both it and the SplitText pieces inside it appear.
   Each piece has its own --delay, so they come in one after another. */
.js [data-anim][data-visible],
.js [data-visible] [data-anim] {
  opacity: 1;
  transform: none;
  filter: none;
}

/* Keep the background from scrolling while the mobile menu (:target) is open. No JS.
   Only at widths where the menu shows (below lg): when the screen widens the
   panel is hidden, and a lock left in place would stop the page from
   scrolling with no visible close button. */
@media (width < 64rem) {
  html:has(.mobile-menu:target),
  html:has(.mobile-menu:target) body {
    overflow: hidden;
  }
}

/* ---------------------------------------------------------------------------
 * trigger="load" — PURE CSS, NO JS.
 *
 * If above-the-fold content waited for the IntersectionObserver, it would
 * stay invisible until hydration and LCP would be tied to hydration time.
 * This animation starts on first paint; the content becomes visible
 * regardless of JS.
 * ------------------------------------------------------------------------- */
.js [data-anim][data-trigger="load"] {
  animation-duration: var(--d, 500ms);
  animation-delay: var(--delay, 0ms);
  animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
  animation-fill-mode: both;
}

.js [data-anim="fade"][data-trigger="load"] { animation-name: reveal-fade; }
.js [data-anim="slide-up"][data-trigger="load"] { animation-name: reveal-slide-up; }
.js [data-anim="slide-left"][data-trigger="load"] { animation-name: reveal-slide-left; }
.js [data-anim="scale"][data-trigger="load"] { animation-name: reveal-scale; }
.js [data-anim="blur"][data-trigger="load"] { animation-name: reveal-blur; }

@keyframes reveal-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes reveal-slide-up {
  from { opacity: 0; transform: translateY(24px); }
  to { opacity: 1; transform: none; }
}
@keyframes reveal-slide-left {
  from { opacity: 0; transform: translateX(24px); }
  to { opacity: 1; transform: none; }
}
@keyframes reveal-scale {
  from { opacity: 0; transform: scale(0.96); }
  to { opacity: 1; transform: none; }
}
@keyframes reveal-blur {
  from { opacity: 0; filter: blur(8px); }
  to { opacity: 1; filter: none; }
}

/* transform does not apply to inline elements. */
[data-split] {
  display: inline-block;
}

/* The "No image" label of a box with no image is for the editor only;
   on the published site the box stays empty. */
.img-empty-text {
  display: none;
}

/* With JS off, content must NEVER stay hidden. */
@media (scripting: none) {
  [data-anim] {
    opacity: 1 !important;
    transform: none !important;
    filter: none !important;
    transition: none !important;
  }
}

@media (prefers-reduced-motion: reduce) {
  [data-anim] {
    opacity: 1 !important;
    transform: none !important;
    filter: none !important;
    transition: none !important;
  }
}

/* ---------------------------------------------------------------------------
 * Broken image — wrong address or missing file.
 * Looks like the block's placeholder instead of the browser's broken icon.
 * ------------------------------------------------------------------------- */
img[data-broken] {
  background: var(--c-surface);
  object-fit: contain;
  /* Keep the alt text readable inside the box, not next to a broken icon. */
  font-size: var(--fs-body);
  color: var(--c-muted);
  text-align: center;
}


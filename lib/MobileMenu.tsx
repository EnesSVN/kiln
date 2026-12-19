import { bt } from "./block-text";
import { visibleLinks } from "./link";
import { LogoContent, type LogoProps } from "./Logo";
import { btnPrimary, logoLink, navLink } from "./styles";
import type { Link } from "./types";

/* A link with an empty address is NOT rendered. Clicking href="" reloads
   the page: visitors pressed a dead button and thought nothing happened.
   If there is a label but no address, the link is left out entirely. */

/**
 * Mobile menu — the SHARED part of all three header blocks. Works without JavaScript.
 *
 * Why :target?
 * There are two ways to open a menu without JS: a hidden checkbox + label,
 * or :target. A checkbox does not touch the address bar or the history —
 * cleaner on that front. But when a link in the menu is clicked, the
 * checkbox stays checked: the page scrolls to the section and the
 * full-screen menu stays ON TOP, so the visitor cannot see where they went.
 * There is no JS-free way to close it (with `:has(:target)` the menu could
 * never be opened again, because the anchor stays targeted for good).
 *
 * With :target, "go to the section" and "close the menu" are the SAME state
 * change: clicking an anchor moves the target from the menu to the section
 * and the menu closes by itself. That is exactly what is needed, so
 * :target stays.
 *
 * :target had two real flaws, both fixed here:
 *
 * 1. The close button was href="#". An empty fragment means "top of the
 *    document": the menu closed but the page also jumped to the top (from
 *    1500px to 0). It now points to a permanently hidden element — the
 *    target EXISTS (not a dead link) but is invisible, so the browser does
 *    not scroll to it.
 *
 * 2. The panel was inside the <Reveal> wrapper. During the animation the
 *    wrapper carries opacity/transform, which creates a stacking context and
 *    trapped the position:fixed panel's z-50 inside its own box: with the
 *    menu open, the content behind it stayed on top. The panel is now
 *    OUTSIDE Reveal, directly under <header>.
 *
 * Accessibility: the menu opens and closes without JS. When JS is available,
 * a small inline script (MENU_SCRIPT) adds to that: it reports the open or
 * closed state (aria-expanded), moves focus to the close button and keeps it
 * inside the panel, closes on Escape, and gives focus back to the menu
 * button when the menu closes.
 */

/**
 * Runs once per page (even with several headers). The event listeners are
 * on the document: menu links are marked with data-kiln-menu-open /
 * data-kiln-menu-close. When a menu link leads to a section, focus is not
 * pulled back; the browser takes the visitor to the section.
 */
export const MENU_SCRIPT = `(function(){
if(window.__kilnMenu)return;window.__kilnMenu=1;
var d=document,last=null;
function panel(){var h=location.hash.slice(1);try{h=decodeURIComponent(h)}catch(e){}
var p=h&&d.getElementById(h);return p&&p.classList.contains("kiln-menu")?p:null}
function sync(){var p=panel();
d.querySelectorAll("[data-kiln-menu-open]").forEach(function(a){a.setAttribute("aria-expanded",p&&a.getAttribute("aria-controls")===p.id?"true":"false")});
if(p){var k=p.querySelector("[data-kiln-menu-close]");if(k)k.focus()}
else if(last&&/-closed$/.test(location.hash))last.focus();
if(!p)last=null}
d.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("[data-kiln-menu-open]");if(a)last=a});
addEventListener("hashchange",sync);
d.addEventListener("keydown",function(e){var p=panel();if(!p)return;
if(e.key==="Escape"){var k=p.querySelector("[data-kiln-menu-close]");if(k){e.preventDefault();k.click()}return}
if(e.key!=="Tab")return;
var f=p.querySelectorAll("a[href],button:not([disabled])");if(!f.length)return;
var first=f[0],lastEl=f[f.length-1],a=d.activeElement;
if(!p.contains(a)){e.preventDefault();(e.shiftKey?lastEl:first).focus()}
else if(e.shiftKey&&a===first){e.preventDefault();lastEl.focus()}
else if(!e.shiftKey&&a===lastEl){e.preventDefault();first.focus()}});
if(d.readyState==="loading")d.addEventListener("DOMContentLoaded",sync);else sync();
})();`;

/** The trigger, the panel and the close target share one family of ids. */
export function menuIds(blockId: string | undefined) {
  const base = `kiln-menu-${blockId ?? "header"}`;
  return { panel: base, closed: `${base}-closed` };
}

const iconButton =
  "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius)] border border-[var(--c-border)] text-[color:var(--c-fg)]";

/** Hamburger — same place, same look in all three headers. */
export function MenuTrigger({ panelId, lang }: { panelId: string; lang?: string }) {
  return (
    <a
      href={`#${panelId}`}
      // MENU_SCRIPT sets aria-expanded before hydration; the mismatch is expected.
      suppressHydrationWarning
      aria-label={bt(lang, "openMenu")}
      aria-controls={panelId}
      data-kiln-menu-open=""
      className={`${iconButton} lg:hidden`}
    >
      <svg
        className="h-5 w-5"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        aria-hidden="true"
      >
        <path d="M3 6h14M3 10h14M3 14h14" strokeLinecap="round" />
      </svg>
    </a>
  );
}

/**
 * Full-screen panel. Must be rendered as a direct child of <header>,
 * OUTSIDE <Reveal> — see point 2 above.
 */
export function MenuPanel({
  ids,
  logo,
  logoProps,
  links,
  cta,
  lang,
  script = true,
}: {
  ids: { panel: string; closed: string };
  logo: string;
  /** Logo image (lib/Logo.tsx); text only if absent. */
  logoProps?: Omit<LogoProps, "logo">;
  links: Link[];
  cta?: Link;
  /** The site's language — built-in text comes from here (lib/block-text.ts). */
  lang?: string;
  /**
   * Whether to print the inline script. Where the page is drawn in the
   * browser (the editor canvas) React never runs it and only warned.
   */
  script?: boolean;
}) {
  return (
    <div className="lg:hidden">
      {/*
        Close target. Permanently hidden: the browser does not scroll to an
        invisible element, so the page stays where it is when the menu closes.
        An empty fragment (href="#") would make the page jump to the top.
      */}
      <span id={ids.closed} className="hidden" aria-hidden="true" />

      <div
        id={ids.panel}
        role="dialog"
        aria-modal="true"
        aria-label={bt(lang, "mobileMenu")}
        className="kiln-menu fixed inset-0 z-50 hidden flex-col overflow-y-auto bg-[var(--c-bg)] p-[var(--pad-band)] target:flex"
      >
        <div className="flex items-center justify-between gap-[var(--space)]">
          <span className={logoLink}>
            <LogoContent logo={logo} {...logoProps} />
          </span>
          <a
            href={`#${ids.closed}`}
            aria-label={bt(lang, "closeMenu")}
            data-kiln-menu-close=""
            className={iconButton}
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
            </svg>
          </a>
        </div>

        <nav
          aria-label={bt(lang, "mobileMenu")}
          className="flex flex-col gap-[var(--space)] pt-[var(--space-lg)]"
        >
          <ul className="flex flex-col gap-[var(--space)]">
            {visibleLinks(links).map((link) => (
              <li key={link.href + link.label}>
                <a href={link.href} className={navLink}>
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
          {cta?.label && cta.href ? (
            <a href={cta.href} className={`${btnPrimary} mt-[var(--space)] self-start`}>
              {cta.label}
            </a>
          ) : null}
        </nav>
      </div>
      {script ? <script dangerouslySetInnerHTML={{ __html: MENU_SCRIPT }} /> : null}
    </div>
  );
}

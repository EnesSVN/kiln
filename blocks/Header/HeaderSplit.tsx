import { bt } from "@/lib/block-text";
import { visibleLinks } from "@/lib/link";
import { Logo, type LogoProps } from "@/lib/Logo";
import { MenuPanel, MenuTrigger, menuIds } from "@/lib/MobileMenu";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { btnPrimary, container, navLink } from "@/lib/styles";
import type { Animation, Link, Responsive, WithNodeId } from "@/lib/types";

/* A link with an empty address is NOT rendered. Clicking href="" reloads
   the page: visitors pressed a dead button and thought nothing happened.
   If there is a label but no address, the link is left out entirely. */

export type HeaderSplitProps = Omit<LogoProps, "logo"> & {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If omitted, the block generates its own id.
   */
  anchorId?: string;
  logo: string;
  /**
   * Where the logo links to. If omitted, the home page ("/"): on a
   * multi-page site visitors can get back home from any page via the logo.
   * The studio preview rewrites this address to its own preview URL.
   */
  logoHref?: string;
  links: Link[];
  /** If the label is empty, no button is rendered. */
  cta?: Link;
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** The site's language, passed in by Render. Used for built-in text. */
  lang?: string;
  /** Where the page is drawn in the browser (the editor canvas), the menu script is left out. */
  clientRender?: boolean;
};

/**
 * Header — Split: logo on the left, nav + CTA button on the right.
 *
 * All three headers share the mobile menu: lib/MobileMenu.tsx.
 */
export function HeaderSplit({
  anchorId,
  id,
  logo,
  logoHref,
  logoImage,
  logoHeight,
  logoText,
  links,
  cta,
  padding,
  animation,
  lang,
  clientRender,
}: WithNodeId<HeaderSplitProps>) {
  const ids = menuIds(id);
  const headerId = anchorId || `site-header-${id ?? "header"}`;

  return (
    <header
      id={headerId}
      className={`border-b border-[var(--c-border)] bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-band)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className={container}>
        <div className="flex items-center justify-between gap-[var(--space-lg)]">
          <Logo href={logoHref} logo={logo} logoImage={logoImage} logoHeight={logoHeight} logoText={logoText} />

          {/* Desktop — nav + CTA on one line. It was cramped at 768px, so the breakpoint is lg. */}
          <div className="hidden items-center gap-[var(--space-lg)] lg:flex">
            <nav aria-label={bt(lang, "mainMenu")}>
              <ul className="flex flex-wrap items-center gap-x-[var(--space-lg)] gap-y-[var(--space)]">
                {visibleLinks(links).map((link) => (
                  <li key={link.href + link.label}>
                    <a href={link.href} className={navLink}>
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            {cta?.label && cta.href ? (
              <a href={cta.href} className={btnPrimary}>
                {cta.label}
              </a>
            ) : null}
          </div>

          <MenuTrigger panelId={ids.panel} lang={lang} />
        </div>
      </Reveal>

      {/* The panel is OUTSIDE Reveal — the reason is in lib/MobileMenu.tsx. */}
      <MenuPanel ids={ids} logo={logo} logoProps={{ logoImage, logoHeight, logoText }} links={links} cta={cta} lang={lang} script={!clientRender} />
    </header>
  );
}

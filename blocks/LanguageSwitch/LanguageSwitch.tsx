import { bt } from "@/lib/block-text";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { container } from "@/lib/styles";
import type { Animation, LanguageLink, Responsive } from "@/lib/types";

export type LanguageSwitchProps = {
  /** Alignment of the links. */
  align?: "left" | "center" | "right";
  /** names: "Türkçe · English". codes: "TR · EN". */
  display?: "names" | "codes";
  /** If not given, it comes from the theme's density setting (thin strip spacing). */
  padding?: Responsive<number>;
  animation?: Animation;
  /** Supplied by the renderer (from the pages); not in site.json. */
  languages?: LanguageLink[];
  lang?: string;
};

/**
 * Each language's name in that language, so visitors recognise their own
 * language even if they don't know the site's. A language missing from the
 * list takes its name from the browser's or server's language data, and
 * failing that, the code in capitals.
 */
const LANG_NAMES: Record<string, string> = {
  ar: "العربية",
  de: "Deutsch",
  en: "English",
  es: "Español",
  fr: "Français",
  it: "Italiano",
  nl: "Nederlands",
  ru: "Русский",
  tr: "Türkçe",
};

export function langName(code: string): string {
  const k = code.toLowerCase().split("-")[0];
  if (LANG_NAMES[k]) return LANG_NAMES[k];
  try {
    const name = new Intl.DisplayNames([k], { type: "language" }).of(k);
    if (name && name !== k) return name.charAt(0).toLocaleUpperCase(k) + name.slice(1);
  } catch {
    // Invalid code: the code itself below.
  }
  return k.toUpperCase();
}

const ALIGN = { left: "justify-start", center: "justify-center", right: "justify-end" } as const;

/**
 * Language switch: a thin strip linking to the page's version in the
 * other language.
 *
 * Plain links: no client component and no browser storage, so the
 * visitor's choice is not remembered. Search engines follow the same
 * links. Each link states its own language (lang, hreflang); the open
 * page's language is marked with aria-current. On a single-language site
 * it renders nothing.
 */
export function LanguageSwitch({ align = "right", display = "names", padding, animation, languages, lang }: LanguageSwitchProps) {
  if (!languages || languages.length < 2) return <></>;
  return (
    <nav
      aria-label={bt(lang, "languages")}
      className={`${padding === undefined ? "px-[var(--pad-band)] py-2" : resp(padding, "p")} text-[length:var(--fs-body)]`}
    >
      <Reveal anim={animation} className={container}>
        <ul className={`flex flex-wrap items-center gap-x-4 gap-y-1 ${ALIGN[align] ?? ALIGN.right}`}>
          {languages.map((l) => (
            <li key={l.lang}>
              <a
                href={l.href}
                lang={l.lang}
                hrefLang={l.lang}
                aria-current={l.current ? "page" : undefined}
                className={`inline-flex min-h-[44px] items-center underline-offset-4 transition-opacity hover:underline ${
                  l.current ? "font-semibold text-[color:var(--c-fg)]" : "text-[color:var(--c-muted)]"
                }`}
              >
                {display === "codes" ? l.lang.toUpperCase() : langName(l.lang)}
              </a>
            </li>
          ))}
        </ul>
      </Reveal>
    </nav>
  );
}

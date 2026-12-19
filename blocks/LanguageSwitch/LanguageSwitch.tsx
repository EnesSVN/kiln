import { bt } from "@/lib/block-text";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { container } from "@/lib/styles";
import type { Animation, LanguageLink, Responsive } from "@/lib/types";

export type LanguageSwitchProps = {
  /** Bağlantıların hizası. */
  align?: "left" | "center" | "right";
  /** names: "Türkçe · English". codes: "TR · EN". */
  display?: "names" | "codes";
  /** Verilmezse temanın yoğunluk ayarından gelir (ince şerit boşluğu). */
  padding?: Responsive<number>;
  animation?: Animation;
  /** Render veriyor (sayfalardan); site.json'da yok. */
  languages?: LanguageLink[];
  lang?: string;
};

/**
 * Dillerin kendi dillerindeki adları: ziyaretçi kendi dilini, sitenin
 * dilini bilmese de tanısın. Listede olmayan dilin adı tarayıcının ya da
 * sunucunun dil verisinden, o da yoksa kodun büyük harfi.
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
    // Geçersiz kod: aşağıda kodun kendisi.
  }
  return k.toUpperCase();
}

const ALIGN = { left: "justify-start", center: "justify-center", right: "justify-end" } as const;

/**
 * Dil seçici — sayfanın öteki dildeki karşılığına giden ince bir şerit.
 *
 * Düz bağlantılar: istemci bileşeni ve tarayıcı deposu yok, ziyaretçinin
 * seçimi hatırlanmıyor. Arama motoru da aynı bağlantıları izliyor. Her
 * bağlantı kendi dilini (lang, hreflang) söylüyor; açık sayfanın dili
 * aria-current ile işaretli. Tek dilli sitede hiçbir şey basmıyor.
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

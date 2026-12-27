/**
 * Built-in text of the blocks — strings the site owner does not write,
 * but which reach screen readers.
 *
 * The language here is the SITE's language, the one visitors see. It is
 * picked from content/site.json (meta.lang).
 *
 * There is nothing in this file besides the table: if the dictionary
 * grows, the site grows with it.
 *
 * These strings used to be hard-coded in Turkish; on an English site a
 * screen reader announced "Menüyü aç" and "Önceki slayt".
 */

/** Fallback when the language is unknown. */
const DEFAULT = "en";

const DICTIONARY = {
  en: {
    mainMenu: "Main menu",
    mobileMenu: "Main menu (mobile)",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    carousel: "carousel",
    slide: "slide",
    imageCarousel: "Image carousel",
    prevSlide: "Previous slide",
    nextSlide: "Next slide",
    locationMap: "Location map",
    goToSlide: "Go to slide {n}",
    slideOfTotal: "Slide {n} of {total}",
    noImage: "No image",
    playVideo: "Play video",
    videoPlayer: "Video player",
    included: "Included",
    notIncluded: "Not included",
    feature: "Feature",
    readMore: "Read more",
    noPosts: "No posts yet.",
    noEntries: "Nothing here yet.",
    entryLink: "Open the link",
    formName: "Name",
    formPhone: "Phone",
    formMessage: "Message",
    formSend: "Send",
    formEmail: "Email",
    newsletterSubscribe: "Subscribe",
    whatsappChat: "Chat on WhatsApp",
    before: "Before",
    after: "After",
    languages: "Language",
    compareSlider: "Drag to compare before and after",
    countdownDays: "days",
    countdownHours: "hours",
    countdownMinutes: "minutes",
    countdownSeconds: "seconds",
    ratingOutOf: "Rated {n} out of 5",
  },
  tr: {
    mainMenu: "Ana menü",
    mobileMenu: "Ana menü (mobil)",
    openMenu: "Menüyü aç",
    closeMenu: "Menüyü kapat",
    carousel: "karusel",
    slide: "slayt",
    imageCarousel: "Görsel karuseli",
    prevSlide: "Önceki slayt",
    nextSlide: "Sonraki slayt",
    locationMap: "Konum haritası",
    goToSlide: "{n}. slayta git",
    slideOfTotal: "{total} slayttan {n}.",
    noImage: "Görsel eklenmedi",
    playVideo: "Videoyu oynat",
    videoPlayer: "Video oynatıcı",
    included: "Var",
    notIncluded: "Yok",
    feature: "Özellik",
    readMore: "Devamını oku",
    noPosts: "Henüz yazı yok.",
    noEntries: "Henüz bir şey eklenmedi.",
    entryLink: "Bağlantıyı aç",
    formName: "İsim",
    formPhone: "Telefon",
    formMessage: "Mesaj",
    formSend: "Gönder",
    formEmail: "E-posta",
    newsletterSubscribe: "Abone ol",
    whatsappChat: "WhatsApp'tan yazın",
    before: "Önce",
    after: "Sonra",
    languages: "Dil",
    compareSlider: "Önce ve sonrayı karşılaştırmak için kaydırın",
    countdownDays: "gün",
    countdownHours: "saat",
    countdownMinutes: "dakika",
    countdownSeconds: "saniye",
    ratingOutOf: "5 üzerinden {n} puan",
  },
} as const;

export type BlockTextKey = keyof (typeof DICTIONARY)["en"];

/**
 * `lang` comes straight from site.meta.lang, so it may be "tr-TR" or
 * "en-GB"; the table is looked up by the primary subtag. A language that
 * is not in the table (e.g. "de") falls back to English — an
 * understandable default beats a string in the wrong language.
 */
export function bt(
  lang: string | undefined,
  key: BlockTextKey,
  /**
   * Placeholders like {n}. Word order differs between languages —
   * "Go to slide 3" in English, "3. slayta git" in Turkish — so the number
   * is not appended to the string but placed INSIDE the sentence.
   */
  values?: Record<string, string | number>,
): string {
  const root = (lang ?? DEFAULT).toLowerCase().split("-")[0];
  const table = (DICTIONARY as Record<string, Record<string, string>>)[root];
  const raw = table?.[key] ?? DICTIONARY[DEFAULT][key];
  if (!values) return raw;
  return raw.replace(/\{(\w+)\}/g, (full, name) =>
    name in values ? String(values[name]) : full,
  );
}

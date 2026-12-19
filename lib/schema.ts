/**
 * Şema = tek doğruluk kaynağı.
 *
 * Bu dosya STUDIO tarafıdır, çıktı repo'suna GİTMEZ (zod bağımlılığı
 * taşımasın diye). Bloklara giden tipler lib/types.ts'te.
 */
import { z } from "zod";
import { BLOCK_DESCRIPTIONS } from "./block-info.mjs";
import { type Lang, type UIKey, ui } from "./i18n";
import { CUSTOM_NAME_PATTERN, CUSTOM_LIMIT, customBlockName } from "./custom-block-core.mjs";
import { moveReservedSlugs } from "./pages";
import { HOME_PAGE, LANG_CODE, secondLang, migrateToPages, slugIssue } from "./pages-core.mjs";
import { PRESETS } from "./presets";
import { COLOR_PATTERN } from "./tokens-core.mjs";
import type { Animation, Density, Site, Tokens } from "./types";
import { newId } from "./id";

/*
  Doğrulama iletileri editörün dilinde. Zod'un kendi iletileri İngilizceydi,
  bizim yazdıklarımız Türkçe: İngilizce arayüzde Türkçe, Türkçe arayüzde
  İngilizce ileti çıkıyordu. Dil editörün dil deposundan ayarlanıyor.
*/
let schemaLang: Lang = "en";

/** Doğrulama iletilerinin dilini ayarlar (Zod'unkiler dahil). */
export function setSchemaLang(lang: Lang): void {
  if (lang === schemaLang) return;
  schemaLang = lang;
  z.config(lang === "tr" ? z.locales.tr() : z.locales.en());
}

const message = (key: UIKey, values?: Record<string, string | number>) => ui(schemaLang, key, values);

/** "pages.0.slug"; boş yol kökün kendisi. */
export function pathLine(path: readonly PropertyKey[]): string {
  return path.map(String).join(".") || message("schemaRoot");
}

/** "pages.0.slug: …" — kullanıcıya gösterilen tek satırlık sorun. */
export function issueLine(issue: { path: readonly PropertyKey[]; message: string }): string {
  return `${pathLine(issue.path)}: ${issue.message}`;
}

/** Arama motorlarının kestiği uzunluklar: başlık 60, açıklama 160. */
export const TITLE_LIMIT = 60;
export const DESCRIPTION_LIMIT = 160;

/** Metni en çok `sinir` karaktere keser; emojiyi ya da birleşik harfi ortadan bölmez. */
export function truncateText(text: string, limit: number): string {
  if (text.length <= limit) return text;
  let result = "";
  for (const letter of text) {
    if (result.length + letter.length > limit) break;
    result += letter;
  }
  return result;
}

/**
 * Uzunluk sınırlı metin: sınırı aşan değer KESİLİR, reddedilmez.
 *
 * `.max(60)` reddediyordu ve bir alanın reddi bütün siteyi düşürüyordu:
 * 61 karakterlik bir ad (ör. sınırı olmayan "yeniden adlandır" penceresinden)
 * kaydedilen siteyi bir sonraki açılışta okunamaz yapıyordu. Arama
 * motorunun keseceği bir metin için siteyi kaybetmek orantısız.
 */
const limitedText = (limit: number) => z.string().transform((m) => truncateText(m, limit));

/** lib/scale.mjs'teki basamaklar — tests/export-files.test.mjs eşitliği denetler. */
export const SPACE_STEPS = [0, 4, 8, 12, 16, 24, 32, 48, 64, 96] as const;

/** T | { base, md?, lg? } */
export const responsive = <T extends z.ZodTypeAny>(inner: T) =>
  z.union([
    inner,
    z.object({
      base: inner,
      md: inner.optional(),
      lg: inner.optional(),
    }),
  ]);

export const AnimationSchema = z.object({
  type: z.enum(["none", "fade", "slide-up", "slide-left", "scale", "blur"]),
  duration: z.number().min(0).max(2000).default(500),
  delay: z.number().min(0).max(2000).default(0),
  trigger: z.enum(["load", "scroll"]).default("scroll"),
  once: z.boolean().default(true),
  splitBy: z.enum(["none", "word", "char"]).default("none"),
  stagger: z.number().min(0).max(200).default(40),
});

export const DensitySchema = z.enum(["compact", "normal", "wide"]);

/**
 * Tema rengi: yalnız #rgb ya da #rrggbb.
 *
 * Geçersiz değer REDDEDİLMİYOR, ilk preset'in rengine onarılıyor. Reddetmek
 * eski bir bozuk kaydı (ör. bg: "#fffff") hiç açılmaz hale getirirdi; onarım
 * siteyi açıyor ve yalnız o rengi düzeltiyor. Renkler CSS'e, SVG'ye ve
 * üretilen koda girdiği için desen her altı anahtarda birden.
 */
const DEFAULT_COLORS = PRESETS[0].tokens.colors;
const color = (key: keyof typeof DEFAULT_COLORS) =>
  z.string().regex(COLOR_PATTERN).catch(DEFAULT_COLORS[key]);

export const TokensSchema = z.object({
  colors: z.object({
    bg: color("bg"),
    fg: color("fg"),
    muted: color("muted"),
    primary: color("primary"),
    primaryFg: color("primaryFg"),
    border: color("border"),
  }),
  font: z.object({ heading: z.string(), body: z.string() }),
  scale: z.object({
    h1: z.number(),
    h2: z.number(),
    h3: z.number(),
    body: z.number(),
  }),
  radius: z.number().min(0).max(24),
  // Eski JSON'lar spacing'i sayı olarak tutuyordu; en yakın yoğunluğa çevrilir.
  spacing: z.union([
    DensitySchema,
    z.number().transform((n): Density => (n <= 12 ? "compact" : n >= 24 ? "wide" : "normal")),
  ]),
});

/** Yazı tarihi: 2026-03-14. Ay ve gün geçerli aralıkta. */
const DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/**
 * Takvimde var olan gün mü? Desen "2026-02-31"i geçiriyordu: sitemap ve
 * tarih biçimi onu "3 Mart" gösterirken JSON-LD ve <time> geçersiz tarihi
 * taşıyordu.
 */
export function isValidDate(dateText: string): boolean {
  if (!DATE_PATTERN.test(dateText)) return false;
  const [y, a, g] = dateText.split("-").map(Number);
  const d = new Date(Date.UTC(y, a - 1, g));
  return d.getUTCFullYear() === y && d.getUTCMonth() === a - 1 && d.getUTCDate() === g;
}

export const NodeSchema = z.object({
  id: z.string(),
  type: z.string(),
  props: z.record(z.string(), z.unknown()),
});

export const PageSchema = z.object({
  slug: z.string(),
  title: limitedText(TITLE_LIMIT),
  description: limitedText(DESCRIPTION_LIMIT).optional(),
  seoTitle: limitedText(TITLE_LIMIT).optional(),
  ogImage: z.string().optional(),
  noindex: z.boolean().optional(),
  post: z
    .object({ date: z.string().refine(isValidDate, { error: () => message("schemaDate") }) })
    .optional(),
  translationOf: z.string().optional(),
  nodes: z.array(NodeSchema),
});

/**
 * Sayfa listesi: tam bir ana sayfa. Adreslerin geçerli ve benzersiz olduğu
 * site düzeyinde denetleniyor (sayfaAdresleriniDenetle): "en/about" gibi
 * bir adres ancak sitenin ikinci dili "en" ise geçerli.
 * Kurallar lib/pages-core.mjs'te — editör aynı fonksiyonla uyarıyor.
 */
const PagesSchema = z
  .array(PageSchema)
  .min(1)
  .superRefine((pages, ctx) => {
    const homeCount = pages.filter((p) => p.slug === HOME_PAGE).length;
    if (homeCount !== 1) {
      ctx.addIssue({ code: "custom", message: message("schemaHomeCount", { count: homeCount }) });
    }
  });

function checkPageUrls(
  site: { meta: { lang: string; altLang?: string }; pages: { slug: string }[] },
  ctx: z.RefinementCtx,
) {
  const code = secondLang(site.meta);
  // İkinci dilin ana sayfası o dilin bütün sayfalarının dayanağı: menüsü,
  // dil seçicinin gideceği yer. Editör onu silmiyor; elle yazılmış kayıt için.
  if (code && !site.pages.some((p) => p.slug === code)) {
    ctx.addIssue({ code: "custom", path: ["meta", "altLang"], message: message("schemaAltHome", { code: code }) });
  }
  site.pages.forEach((p, i) => {
    if (p.slug === HOME_PAGE) return;
    const prev = site.pages.slice(0, i).map((x) => x.slug);
    const issue = slugIssue(p.slug, prev, code);
    if (issue) {
      ctx.addIssue({ code: "custom", path: ["pages", i, "slug"], message: `${message(issue as UIKey)} "${p.slug}"` });
    }
  });
}

/**
 * Kendi blokların. Kaynağın kurallara uygunluğu (import'lar, "use client")
 * burada değil, editörde ve export'ta denetleniyor (lib/custom-block-core.mjs):
 * şema yalnızca kaydın biçimine bakıyor ki kuralı bozan eski bir kayıt
 * yine de açılsın ve düzeltilebilsin.
 */
const CustomBlocksSchema = z
  .array(
    z.object({
      name: z.string().regex(CUSTOM_NAME_PATTERN, { error: () => message("schemaCustomName") }),
      source: z.string().max(CUSTOM_LIMIT.size),
    }),
  )
  .max(CUSTOM_LIMIT.count)
  .superRefine((list, ctx) => {
    const seen = new Set<string>();
    list.forEach((b, i) => {
      if (b.name in BLOCK_DESCRIPTIONS) {
        ctx.addIssue({ code: "custom", path: [i, "name"], message: message("schemaCustomBuiltin", { name: b.name }) });
      }
      if (seen.has(b.name)) {
        ctx.addIssue({ code: "custom", path: [i, "name"], message: message("schemaCustomTwice", { name: b.name }) });
      }
      seen.add(b.name);
      const inSource = customBlockName(b.source);
      if (inSource !== b.name) {
        ctx.addIssue({
          code: "custom",
          path: [i, "source"],
          message: message("schemaCustomMismatch", { source: inSource ?? message("schemaNone"), name: b.name }),
        });
      }
    });
  });

const SiteObjectSchema = z.object({
  // id'si olmayan eski/elle yazılmış JSON'lar okunduğunda kimlik üretilir.
  id: z.string().min(1).default(newId),
  version: z.literal(2),
  meta: z.object({
    title: limitedText(TITLE_LIMIT),
    description: limitedText(DESCRIPTION_LIMIT),
    // Yayın adresi. Biçimi dışa aktarımda düzeltiliyor (export-core ·
    // siteAdresi); geçersizse yer tutucuya düşülüyor, site reddedilmiyor.
    url: z.string().optional(),
    ogImage: z.string().optional(),
    lang: z.string().default("tr"),
    altLang: z
      .string()
      .regex(LANG_CODE, { error: () => message("schemaAltLang") })
      .optional(),
    business: z
      .object({
        // JSON-LD LocalBusiness için
        name: z.string(),
        phone: z.string().optional(),
        address: z.string().optional(),
        geo: z.tuple([z.number(), z.number()]).optional(),
      })
      .optional(),
  }),
  tokens: TokensSchema,
  pages: PagesSchema,
  locked: z.array(z.string()).optional(),
  custom: CustomBlocksSchema.optional(),
}).superRefine(checkPageUrls);

/**
 * 1. sürüm kayıtları (tek sayfa, bloklar `nodes`'ta) okunurken tek sayfalık
 * siteye çevrilir: eski localStorage kayıtları, "JSON indir" dosyaları ve
 * eski zip'lerin content/page.json'ı açılmaya devam ediyor.
 */
/**
 * Block prop keys that older versions saved under Turkish names. Sites saved
 * before the rename keep their contact form labels.
 */
const LEGACY_PROP_KEYS: Record<string, Record<string, string>> = {
  Contact: { gonderEtiketi: "submitLabel", formEtiketleri: "formLabels" },
};
const LEGACY_FORM_LABEL_KEYS: Record<string, string> = { isim: "name", telefon: "phone", mesaj: "message" };

function renameKeys(obj: Record<string, unknown>, keys: Record<string, string>): Record<string, unknown> {
  let out = obj;
  for (const [from, to] of Object.entries(keys)) {
    if (from in out) {
      const { [from]: value, ...rest } = out;
      out = to in rest ? rest : { ...rest, [to]: value };
    }
  }
  return out;
}

/** Renames legacy prop keys on every block of every page. Returns the input untouched when nothing changes. */
export function upgradeLegacyProps(raw: unknown): unknown {
  const site = raw as { pages?: { nodes?: { type?: unknown; props?: unknown }[] }[] } | null;
  if (!site || typeof site !== "object" || !Array.isArray(site.pages)) return raw;
  let changed = false;
  const pages = site.pages.map((page) => {
    if (!page || typeof page !== "object" || !Array.isArray(page.nodes)) return page;
    const nodes = page.nodes.map((node) => {
      const keys = node && typeof node.type === "string" ? LEGACY_PROP_KEYS[node.type] : undefined;
      if (!keys || !node.props || typeof node.props !== "object") return node;
      let props = renameKeys(node.props as Record<string, unknown>, keys);
      const labels = props.formLabels;
      if (labels && typeof labels === "object" && !Array.isArray(labels)) {
        const upgraded = renameKeys(labels as Record<string, unknown>, LEGACY_FORM_LABEL_KEYS);
        if (upgraded !== labels) props = { ...props, formLabels: upgraded };
      }
      if (props === node.props) return node;
      changed = true;
      return { ...node, props };
    });
    return nodes.some((n, i) => n !== page.nodes![i]) ? { ...page, nodes } : page;
  });
  return changed ? { ...site, pages } : raw;
}

export const SiteSchema = z.preprocess(
  (raw) => upgradeLegacyProps(moveReservedSlugs(migrateToPages(raw))),
  SiteObjectSchema,
);

/**
 * Şema ile lib/types.ts birbirinden kaçarsa burası derlenmez.
 * Faz 3'te bloklar types.ts'e güvenecek, şema ise doğrulamayı yapacak —
 * ikisinin aynı şeyi söylediğinden emin olmak gerekiyor.
 */
type Assert<_A extends _B, _B> = true;
export type _AnimationMatches = Assert<z.infer<typeof AnimationSchema>, Animation>;
export type _TokensMatches = Assert<z.infer<typeof TokensSchema>, Tokens>;
export type _SiteMatches = Assert<z.infer<typeof SiteSchema>, Site>;

/** Ham JSON → doğrulanmış Site. Hatalıysa fırlatır. */
export function parseSite(input: unknown): Site {
  return SiteSchema.parse(input);
}

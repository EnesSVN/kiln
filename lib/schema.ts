/**
 * Şema = tek doğruluk kaynağı.
 *
 * Bu dosya STUDIO tarafıdır, çıktı repo'suna GİTMEZ (zod bağımlılığı
 * taşımasın diye). Bloklara giden tipler lib/types.ts'te.
 */
import { z } from "zod";
import { BLOK_ACIKLAMA } from "./block-info.mjs";
import { type Lang, type UIKey, ui } from "./i18n";
import { OZEL_AD_DESENI, OZEL_SINIR, ozelBlokAdi } from "./ozel-blok-core.mjs";
import { ayrilmisAdresleriTasi } from "./pages";
import { ANA_SAYFA, sayfalaraTasi, slugSorunu } from "./pages-core.mjs";
import { PRESETS } from "./presets";
import { RENK_DESENI } from "./tokens-core.mjs";
import type { Animation, Density, Site, Space, Tokens } from "./types";
import { yeniKimlik } from "./kimlik";

/*
  Doğrulama iletileri editörün dilinde. Zod'un kendi iletileri İngilizceydi,
  bizim yazdıklarımız Türkçe: İngilizce arayüzde Türkçe, Türkçe arayüzde
  İngilizce ileti çıkıyordu. Dil editörün dil deposundan ayarlanıyor.
*/
let semaDili: Lang = "en";

/** Doğrulama iletilerinin dilini ayarlar (Zod'unkiler dahil). */
export function semaDiliniAyarla(lang: Lang): void {
  if (lang === semaDili) return;
  semaDili = lang;
  z.config(lang === "tr" ? z.locales.tr() : z.locales.en());
}

const ileti = (anahtar: UIKey, degerler?: Record<string, string | number>) => ui(semaDili, anahtar, degerler);

/** "pages.0.slug"; boş yol kökün kendisi. */
export function yolSatiri(yol: readonly PropertyKey[]): string {
  return yol.map(String).join(".") || ileti("schemaRoot");
}

/** "pages.0.slug: …" — kullanıcıya gösterilen tek satırlık sorun. */
export function sorunSatiri(sorun: { path: readonly PropertyKey[]; message: string }): string {
  return `${yolSatiri(sorun.path)}: ${sorun.message}`;
}

/** Arama motorlarının kestiği uzunluklar: başlık 60, açıklama 160. */
export const BASLIK_SINIRI = 60;
export const ACIKLAMA_SINIRI = 160;

/** Metni en çok `sinir` karaktere keser; emojiyi ya da birleşik harfi ortadan bölmez. */
export function metniKes(metin: string, sinir: number): string {
  if (metin.length <= sinir) return metin;
  let sonuc = "";
  for (const harf of metin) {
    if (sonuc.length + harf.length > sinir) break;
    sonuc += harf;
  }
  return sonuc;
}

/**
 * Uzunluk sınırlı metin: sınırı aşan değer KESİLİR, reddedilmez.
 *
 * `.max(60)` reddediyordu ve bir alanın reddi bütün siteyi düşürüyordu:
 * 61 karakterlik bir ad (ör. sınırı olmayan "yeniden adlandır" penceresinden)
 * kaydedilen siteyi bir sonraki açılışta okunamaz yapıyordu. Arama
 * motorunun keseceği bir metin için siteyi kaybetmek orantısız.
 */
const sinirliMetin = (sinir: number) => z.string().transform((m) => metniKes(m, sinir));

/** lib/scale.mjs'teki basamaklar — tests/export-files.test.mjs eşitliği denetler. */
export const SPACE_STEPS = [0, 4, 8, 12, 16, 24, 32, 48, 64, 96] as const;

export const SpaceSchema = z.union(
  SPACE_STEPS.map((n) => z.literal(n)) as unknown as [
    z.ZodLiteral<0>,
    z.ZodLiteral<4>,
    ...z.ZodLiteral<Space>[],
  ],
);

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

/** Rule 7: alt metni olmayan görsel export edilemez. */
/**
 * src ve alt BOŞ OLABİLİR — bilerek.
 *
 * Önceden ikisi de .min(1) idi. Sonuç: kullanıcı alt metnini silip sayfayı
 * yenilediğinde site şemadan geçmiyor, loadSite null dönüyor ve editör demo
 * siteye düşüyordu — sessiz veri kaybı. Kural 7 (alt zorunlu) yükleme
 * anında değil DIŞA AKTARMA anında zorlanıyor: lib/export-core.mjs boş alt
 * metniyle zip üretmeyi hangi blok olduğunu söyleyerek reddediyor,
 * ImageField de alanın altında uyarı gösteriyor.
 */
export const ImageSchema = z.object({
  src: z.string(),
  alt: z.string(),
  sources: z
    .array(z.object({ w: z.number().int().positive(), src: z.string() }))
    .optional(),
});

export const LinkSchema = z.object({
  label: z.string().min(1),
  href: z.string().min(1),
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
const VARSAYILAN_RENK = PRESETS[0].tokens.colors;
const renk = (anahtar: keyof typeof VARSAYILAN_RENK) =>
  z.string().regex(RENK_DESENI).catch(VARSAYILAN_RENK[anahtar]);

export const TokensSchema = z.object({
  colors: z.object({
    bg: renk("bg"),
    fg: renk("fg"),
    muted: renk("muted"),
    primary: renk("primary"),
    primaryFg: renk("primaryFg"),
    border: renk("border"),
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
const TARIH_DESENI = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/**
 * Takvimde var olan gün mü? Desen "2026-02-31"i geçiriyordu: sitemap ve
 * tarih biçimi onu "3 Mart" gösterirken JSON-LD ve <time> geçersiz tarihi
 * taşıyordu.
 */
export function takvimdeVarMi(tarih: string): boolean {
  if (!TARIH_DESENI.test(tarih)) return false;
  const [y, a, g] = tarih.split("-").map(Number);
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
  title: sinirliMetin(BASLIK_SINIRI),
  description: sinirliMetin(ACIKLAMA_SINIRI).optional(),
  seoTitle: sinirliMetin(BASLIK_SINIRI).optional(),
  ogImage: z.string().optional(),
  noindex: z.boolean().optional(),
  post: z
    .object({ date: z.string().refine(takvimdeVarMi, { error: () => ileti("schemaDate") }) })
    .optional(),
  nodes: z.array(NodeSchema),
});

/**
 * Sayfa listesi: tam bir ana sayfa, geçerli ve benzersiz adresler.
 * Kurallar lib/pages-core.mjs'te — editör aynı fonksiyonla uyarıyor.
 */
const PagesSchema = z
  .array(PageSchema)
  .min(1)
  .superRefine((pages, ctx) => {
    const anaSayisi = pages.filter((p) => p.slug === ANA_SAYFA).length;
    if (anaSayisi !== 1) {
      ctx.addIssue({ code: "custom", message: ileti("schemaHomeCount", { count: anaSayisi }) });
    }
    pages.forEach((p, i) => {
      if (p.slug === ANA_SAYFA) return;
      const onceki = pages.slice(0, i).map((x) => x.slug);
      const sorun = slugSorunu(p.slug, onceki);
      if (sorun) ctx.addIssue({ code: "custom", path: [i, "slug"], message: `${ileti(sorun as UIKey)} "${p.slug}"` });
    });
  });

/**
 * Kendi blokların. Kaynağın kurallara uygunluğu (import'lar, "use client")
 * burada değil, editörde ve export'ta denetleniyor (lib/ozel-blok-core.mjs):
 * şema yalnızca kaydın biçimine bakıyor ki kuralı bozan eski bir kayıt
 * yine de açılsın ve düzeltilebilsin.
 */
const CustomBlocksSchema = z
  .array(
    z.object({
      name: z.string().regex(OZEL_AD_DESENI, { error: () => ileti("schemaCustomName") }),
      source: z.string().max(OZEL_SINIR.boyut),
    }),
  )
  .max(OZEL_SINIR.adet)
  .superRefine((liste, ctx) => {
    const gorulen = new Set<string>();
    liste.forEach((b, i) => {
      if (b.name in BLOK_ACIKLAMA) {
        ctx.addIssue({ code: "custom", path: [i, "name"], message: ileti("schemaCustomBuiltin", { name: b.name }) });
      }
      if (gorulen.has(b.name)) {
        ctx.addIssue({ code: "custom", path: [i, "name"], message: ileti("schemaCustomTwice", { name: b.name }) });
      }
      gorulen.add(b.name);
      const kaynaktaki = ozelBlokAdi(b.source);
      if (kaynaktaki !== b.name) {
        ctx.addIssue({
          code: "custom",
          path: [i, "source"],
          message: ileti("schemaCustomMismatch", { source: kaynaktaki ?? ileti("schemaNone"), name: b.name }),
        });
      }
    });
  });

const SiteObjectSchema = z.object({
  // id'si olmayan eski/elle yazılmış JSON'lar okunduğunda kimlik üretilir.
  id: z.string().min(1).default(yeniKimlik),
  version: z.literal(2),
  meta: z.object({
    title: sinirliMetin(BASLIK_SINIRI),
    description: sinirliMetin(ACIKLAMA_SINIRI),
    // Yayın adresi. Biçimi dışa aktarımda düzeltiliyor (export-core ·
    // siteAdresi); geçersizse yer tutucuya düşülüyor, site reddedilmiyor.
    url: z.string().optional(),
    ogImage: z.string().optional(),
    lang: z.string().default("tr"),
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
});

/**
 * 1. sürüm kayıtları (tek sayfa, bloklar `nodes`'ta) okunurken tek sayfalık
 * siteye çevrilir: eski localStorage kayıtları, "JSON indir" dosyaları ve
 * eski zip'lerin content/page.json'ı açılmaya devam ediyor.
 */
export const SiteSchema = z.preprocess(
  (ham) => ayrilmisAdresleriTasi(sayfalaraTasi(ham)),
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

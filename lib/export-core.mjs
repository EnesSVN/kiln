import { BLOCK_DESCRIPTIONS } from "./block-info.mjs";
/**
 * Zip içeriğini üreten çekirdek. Düz JS — hem tarayıcı (lib/export.ts) hem
 * Node (scripts/verify-export.mjs) aynı kodu koşsun diye. CI'daki test ile
 * kullanıcının indirdiği zip birebir aynı yoldan çıkmalı.
 *
 * Çıktı repo'suna GİTMEZ.
 */
import {
  FONT_CATALOG,
  FONT_SUBSETS,
  SYSTEM_STACK,
  fallbackList,
  isCatalogKey,
} from "./font-catalog.mjs";
import {
  CUSTOM_FOLDER,
  checkCustomBlock,
  customBlockFile,
  customBlocks,
  customRespUsage,
} from "./ozel-blok-core.mjs";
import { HOME_PAGE, secondLang, isInSecondLang, pageLang, pagePath, migrateToPages, truncateSlug, slugIssue, allNodes } from "./pages-core.mjs";
import { SCALE, nearestStep } from "./scale.mjs";
import { validColor, tokenCss } from "./tokens-core.mjs";
import { siteUrl } from "./site-adresi.mjs";

const TEMPLATE_MAP = {
  "template/env.example.tpl": ".env.example",
  "template/app/site-url.ts.tpl": "app/site-url.ts",
  "template/package.json.tpl": "package.json",
  "template/next.config.mjs.tpl": "next.config.mjs",
  "template/postcss.config.mjs.tpl": "postcss.config.mjs",
  "template/tsconfig.json.tpl": "tsconfig.json",
  "template/gitignore.tpl": ".gitignore",
  "template/README.md.tpl": "README.md",
  "template/app/layout.tsx.tpl": "app/layout.tsx",
  "template/app/page.tsx.tpl": "app/page.tsx",
  "template/app/content.ts.tpl": "app/content.ts",
  "template/app/globals.css.tpl": "app/globals.css",
  "template/app/sitemap.ts.tpl": "app/sitemap.ts",
  "template/app/robots.ts.tpl": "app/robots.ts",
  "template/app/manifest.ts.tpl": "app/manifest.ts",
  "template/app/opengraph-image.tsx.tpl": "app/opengraph-image.tsx",
  "template/app/og-card.tsx.tpl": "app/og-card.tsx",
  "template/app/apple-icon.tsx.tpl": "app/apple-icon.tsx",
  "template/app/not-found.tsx.tpl": "app/not-found.tsx",
};

/**
 * Yalnızca sitede ana sayfadan başka sayfa varsa yazılan şablonlar.
 * Tek sayfalık sitede boş bir [slug] rotası taşımak "kullanılmayan dosya
 * yok" iddiasını çürütürdü.
 */
const MULTI_PAGE_TEMPLATES = {
  "template/app/[slug]/page.tsx.tpl": "app/[slug]/page.tsx",
  "template/app/[slug]/opengraph-image.tsx.tpl": "app/[slug]/opengraph-image.tsx",
};

/**
 * Astro çıktısının şablonları. Aynı bloklar, aynı lib, aynı content/site.json;
 * yalnızca sayfaları kuran kabuk farklı. globals.css iki çıktıda ortak.
 */
const ASTRO_TEMPLATE_MAP = {
  "template/astro/package.json.tpl": "package.json",
  "template/astro/astro.config.mjs.tpl": "astro.config.mjs",
  "template/astro/tsconfig.json.tpl": "tsconfig.json",
  "template/astro/gitignore.tpl": ".gitignore",
  "template/astro/env.example.tpl": ".env.example",
  "template/astro/README.md.tpl": "README.md",
  "template/astro/src/content.ts.tpl": "src/content.ts",
  "template/astro/src/layouts/Layout.astro.tpl": "src/layouts/Layout.astro",
  "template/astro/src/components/Blocks.astro.tpl": "src/components/Blocks.astro",
  "template/astro/src/pages/index.astro.tpl": "src/pages/index.astro",
  "template/astro/src/pages/sitemap.xml.ts.tpl": "src/pages/sitemap.xml.ts",
  "template/astro/src/pages/robots.txt.ts.tpl": "src/pages/robots.txt.ts",
  "template/astro/src/pages/manifest.webmanifest.ts.tpl": "src/pages/manifest.webmanifest.ts",
  "template/astro/src/pages/404.astro.tpl": "src/pages/404.astro",
  "template/app/globals.css.tpl": "src/styles/globals.css",
};

/**
 * İki dilli Next çıktısında yeri değişen şablonlar: kök düzen her dilin
 * rota grubuna, ana sayfa ve kartı grubun içine, 404 app/global-not-found.tsx'e
 * (buildProjectFiles · kod).
 */
const BILINGUAL_MOVES = {
  "template/app/layout.tsx.tpl": "app/kok.tsx",
  "template/app/page.tsx.tpl": "app/(site)/page.tsx",
  "template/app/opengraph-image.tsx.tpl": "app/(site)/opengraph-image.tsx",
  "template/app/not-found.tsx.tpl": "app/global-not-found.tsx",
};

/**
 * Sitenin dilindeki sayfaların rota grubu. Adı dilden bağımsız: kod her
 * dilde aynı kalsın (verify:export yorumsuz kodu dosya dosya karşılaştırıyor).
 */
const MAIN_GROUP = "site";

const ASTRO_MULTI_PAGE_TEMPLATES = {
  "template/astro/src/pages/[slug].astro.tpl": "src/pages/[slug].astro",
};

/**
 * Astro çıktısının kendi paketleri. Studio bunları kurmuyor, sürümleri
 * burada; `npm run verify:export -- --astro` her seferinde bu sürümleri
 * kurup derlediği için kırılan bir güncelleme CI'da görünür.
 * Tailwind'in Vite eklentisi tailwindcss ile aynı sürümde tutuluyor.
 */
const ASTRO_PACKAGES = {
  astro: "^7.5.2",
  "@astrojs/react": "^7.1.10",
};

/** Çıktı türleri. Varsayılan Next.js. */
export const TARGETS = ["next", "astro"];

/**
 * İndirilen projenin dili: README ve yorumlar.
 *
 * site.meta.lang "tr" ya da "tr-TR" ise Türkçe, başka her dilde (boş dahil)
 * İngilizce. Kiln'i deneyenlerin çoğu Türkçe bilmiyor; Almanca bir siteyi
 * indiren kişi Türkçe yorumdan çok İngilizceden yararlanır.
 */
export function outputLang(lang) {
  return String(lang ?? "").toLowerCase().split("-")[0] === "tr" ? "tr" : "en";
}

/** Dile göre şablon karşılıkları. Listede olmayan şablon iki dilde ortak. */
const LANG_TEMPLATE = {
  en: {
    "template/README.md.tpl": "template/README.en.md.tpl",
    "template/astro/README.md.tpl": "template/astro/README.en.md.tpl",
  },
};

/**
 * Yorumları çıktı diline çevirir. Kaynak yorumlar Türkçe; İngilizce
 * aralıklar bundle.mjs'te hesaplanıp COMMENTS_EN olarak geliyor. Yalnızca
 * yorum aralıkları değişiyor, kod bayt bayt aynı kalıyor (verify:export
 * bunu denetler).
 */
function translateComments(path, text, locale, commentsEn) {
  const changes = locale === "en" ? commentsEn?.[path] : null;
  if (!changes) return text;
  let out = text;
  for (const [start, last, updated] of [...changes].sort((a, b) => b[0] - a[0])) {
    out = out.slice(0, start) + updated + out.slice(last);
  }
  return out;
}

/** Kodun içinde üretilen yorumlar — şablonda değil burada yazıldıkları için. */
const GENERATED = {
  tr: {
    registry:
      "/**\n * Blok kayıt defteri. content/site.json'daki `type` alanı buradaki\n * anahtarla eşleşir.\n */",
    tokens: "/* content/site.json içindeki token'lardan üretildi. */",
    theme:
      "/*\n * Aynı renkleri Tailwind yardımcı sınıfı olarak da açar: bg-primary,\n * text-muted, border-border gibi. Elle blok yazarken işinize yarar.\n */",
    noSpacing: "/* Bu sayfa dinamik boşluk sınıfı kullanmıyor. */",
  },
  en: {
    registry:
      "/**\n * Block registry. The `type` field in content/site.json matches a key\n * here.\n */",
    tokens: "/* Generated from the tokens in content/site.json. */",
    theme:
      "/*\n * Exposes the same colors as Tailwind utilities too: bg-primary,\n * text-muted, border-border and so on. Handy when writing blocks by hand.\n */",
    noSpacing: "/* This page uses no dynamic spacing classes. */",
  },
};

function render(tpl, vars) {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in vars)) throw new Error(`[export] şablon değişkeni eksik: ${key}`);
    return vars[key];
  });
}

/** Adresi girilmemiş sitenin yer tutucusu. Derleme bunu görünce uyarır. */
export const EXAMPLE_URL = "https://example.com";

// siteAdresi ayrı dosyada: editör onu kullanıyor ama dışa aktarma kodunun
// tamamını açılışta yüklememeli (lib/site-adresi.mjs).
export { siteUrl };

/** Zip'in ve package.json'un adı: "Kepenk Atölyesi" -> "kepenk-atolyesi". */
export function slugify(title) {
  return truncateSlug(title, 60) || "site";
}

/**
 * Ana ekrandaki kısa ad: başlığın "|", "—" ya da boşluklu tireden önceki
 * kısmı. Yalın tire bölmüyor: "Ali-Usta Kebap" "Ali" olmasın.
 */
export const SHORT_NAME_SEPARATOR = /\s*(?:\||[\u2014\u2013]|\s-\s)\s*/;
export function shortName(title) {
  return title.split(SHORT_NAME_SEPARATOR)[0].trim().slice(0, 24) || title;
}

/** Ölçek dışı değer en yakın basamağa — lib/responsive.ts ile aynı fonksiyon. */
const step = (value) => SCALE[nearestStep(value)];

/**
 * Bu sitenin GERÇEKTEN ürettiği boşluk sınıfları.
 *
 * Studio'daki geniş güvenli liste (~200 sınıf) çıktıya kopyalanmaz;
 * burada sadece sitenin sayfalarında geçen değerlerin karşılıkları
 * toplanır. Tek sınıf listesi bütün sayfalara yetiyor: globals.css ortak.
 */
export function collectRespClasses(rawSite, respUsage) {
  const classes = new Set();
  const site = migrateToPages(rawSite);

  for (const node of allNodes(site)) {
    const usage = respUsage[node.type] ?? [];
    for (const [prop, prefix] of usage) {
      const value = node.props?.[prop];
      if (value === undefined || value === null) continue;

      if (typeof value === "number") {
        classes.add(`${prefix}-${step(value)}`);
        continue;
      }
      if (typeof value === "object") {
        if (value.base !== undefined) classes.add(`${prefix}-${step(value.base)}`);
        if (value.md !== undefined) classes.add(`md:${prefix}-${step(value.md)}`);
        if (value.lg !== undefined) classes.add(`lg:${prefix}-${step(value.lg)}`);
      }
    }
  }

  return [...classes].sort();
}

/**
 * Sitenin referans verdiği YEREL varlık yolları ("/demo/kepenk.svg" gibi).
 *
 * Adresle bağlanan görseller https:// ile başlar ve zip'e girmesi gerekmez;
 * studio'da yüklenenler externalizeImages ile ayrıca çıkarılır. Ama demo site (ve
 * elle yazılmış JSON'lar) public/ altındaki dosyalara işaret edebiliyor;
 * onları taşımazsak indirilen sitede görsel 404 veriyor.
 */
export function collectLocalAssets(rawSite) {
  const refs = new Set();
  const site = migrateToPages(rawSite);

  const visit = (value) => {
    if (typeof value === "string") {
      if (value.startsWith("/") && /\.[a-z0-9]{2,5}$/i.test(value)) refs.add(value);
      return;
    }
    if (Array.isArray(value)) return value.forEach(visit);
    if (value && typeof value === "object") return Object.values(value).forEach(visit);
  };

  allNodes(site).forEach((n) => visit(n.props));
  visit(site.meta.ogImage);
  site.pages.forEach((p) => visit(p.ogImage));

  return [...refs].sort();
}

/**
 * blocks/index.ts. Kendi blokları (ozelAdlar) varsayılan dışa aktarımla
 * yazılıyor; kullanılmasalar da kayıtlı: proje sahibi onları site.json'a
 * elle ekleyebilsin.
 */
function renderRegistry(usedTypes, blockFiles, locale, customNames = []) {
  const builtIn = usedTypes.filter((t) => blockFiles[t]);
  const imports = [
    ...builtIn.map((t) => {
      const rel = blockFiles[t].replace(/^blocks\//, "").replace(/\.tsx$/, "");
      return `import { ${t} } from "./${rel}";`;
    }),
    ...customNames.map((t) => `import ${t} from "./${CUSTOM_FOLDER.replace(/^blocks\//, "")}/${t}";`),
  ].join("\n");

  const all = [...builtIn, ...customNames];
  const named = all.join(", ");
  const entries = all.map((t) => `  ${t},`).join("\n");

  return `${imports}

export { ${named} };

${GENERATED[locale].registry}
export const blocks: Record<string, React.ComponentType<any>> = {
${entries}
};
`;
}

/**
 * Çıktıdaki font kurulumu.
 *
 * Fontlar CDN <link>'i ile DEĞİL, next/font ile geliyor: dosyalar build
 * sırasında indirilip repo'nun kendi alanından servis ediliyor. Üçüncü parti
 * istek yok, layout shift yok.
 *
 * SADECE seçilen fontlar üretilir — studio 8 fontu önizlemek için yüklüyor
 * olabilir ama çıktıya ikisi giriyor.
 *
 * Token'daki değer katalog anahtarı değilse (elle yazılmış CSS yığını)
 * o slot için yükleyici üretilmez, değer tokens.css'e düz yazılır.
 */
function fontPlan(tokens) {
  const loaders = [];
  const cssVars = {};

  for (const slot of ["heading", "body"]) {
    const value = tokens.font?.[slot];
    if (isCatalogKey(value)) {
      loaders.push({
        slot,
        google: FONT_CATALOG[value].google,
        fallback: fallbackList(value),
      });
    } else {
      cssVars[`--font-${slot}`] = value || SYSTEM_STACK;
    }
  }

  if (loaders.length === 0) {
    return { cssVars, fontImport: "", fontDeclarations: 'const rootClassName = "antialiased";\n' };
  }

  const names = [...new Set(loaders.map((l) => l.google))].sort();
  const fontImport = `import { ${names.join(", ")} } from "next/font/google";\n`;

  const decls = loaders
    .map(
      (l) =>
        `const ${l.slot}Font = ${l.google}({\n` +
        `  subsets: ${JSON.stringify(FONT_SUBSETS)},\n` +
        `  display: "swap",\n` +
        `  variable: "--font-${l.slot}",\n` +
        `  fallback: ${JSON.stringify(l.fallback)},\n` +
        `});`,
    )
    .join("\n\n");

  const classParts = loaders.map((l) => `\${${l.slot}Font.variable}`).join(" ");
  const rootClass = `const rootClassName = \`antialiased ${classParts}\`;\n`;

  return { cssVars, fontImport, fontDeclarations: `${decls}\n\n${rootClass}` };
}

/**
 * Astro çıktısında fontlar: Astro'nun kendi font desteği (`fonts` ayarı).
 * next/font gibi o da dosyaları build sırasında indirip sitenin kendi
 * alanından servis ediyor; tarayıcı Google'a istek atmıyor.
 *
 * Katalogdaki fontların hepsi değişken font; ağırlık ekseninin tamamı
 * isteniyor (FONT_CATALOG'daki `weights`).
 */
function fontPlanAstro(tokens) {
  const arrayLiteral = (list) => `[${list.map((x) => JSON.stringify(x)).join(", ")}]`;
  const cssVars = {};
  const families = [];
  for (const slot of ["heading", "body"]) {
    const value = tokens.font?.[slot];
    if (isCatalogKey(value)) families.push({ slot, ...FONT_CATALOG[value], fallback: fallbackList(value) });
    else cssVars[`--font-${slot}`] = value || SYSTEM_STACK;
  }
  if (!families.length) {
    return { cssVars, fontProviderImport: "", fontConfig: "", fontComponentImport: "", fontTags: "" };
  }
  const fontEntries = families
    .map(
      (a) =>
        "    {\n" +
        "      provider: fontProviders.google(),\n" +
        `      name: ${JSON.stringify(a.label)},\n` +
        `      cssVariable: "--font-${a.slot}",\n` +
        `      subsets: ${arrayLiteral(FONT_SUBSETS)},\n` +
        `      weights: ${arrayLiteral([a.weights])},\n` +
        `      fallbacks: ${arrayLiteral(a.fallback)},\n` +
        "    },\n",
    )
    .join("");
  return {
    cssVars,
    fontProviderImport: ", fontProviders",
    fontConfig: `  fonts: [\n${fontEntries}  ],\n`,
    fontComponentImport: 'import { Font } from "astro:assets";\n',
    fontTags: families.map((a) => `    <Font cssVariable="--font-${a.slot}" preload />\n`).join(""),
  };
}

function renderTokensCss(tokens, extraVars, locale) {
  // resolveFont VERİLMİYOR: --font-heading/--font-body'yi next/font <html>
  // üzerinde tanımlıyor, burada da basarsak çakışırlar.
  return `${GENERATED[locale].tokens}
${tokenCss(tokens, ":root", { extraVars })}

${GENERATED[locale].theme}
@theme inline {
  --color-bg: var(--c-bg);
  --color-fg: var(--c-fg);
  --color-muted: var(--c-muted);
  --color-primary: var(--c-primary);
  --color-primary-fg: var(--c-primary-fg);
  --color-border: var(--c-border);
}
`;
}

function jsonBlock(obj, indentSpaces) {
  const pad = " ".repeat(indentSpaces);
  return JSON.stringify(obj, null, 2)
    .split("\n")
    .map((line, i) => (i === 0 ? line : pad + line))
    .join("\n");
}

/**
 * site + bundle -> { yol: içerik } haritası.
 * Zip'e çevirme işi çağırana ait.
 */
/** data URI mime -> dosya uzantısı. */
const EXTENSIONS = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/svg+xml": "svg",
};

/** Kısa, kararlı içerik damgası — aynı görsel iki kez yazılmasın diye. */
function contentHash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/**
 * Gömülü görselleri dosyaya çıkarır.
 *
 * Studio'da yüklenen görseller site JSON'una data URI olarak gömülüyor
 * (tarayıcıda dosya sistemi yok). İndirilen repo'da bunun yeri yok: elle
 * yazılmış görünmesi gereken bir projede 300 KB'lık base64 satırı ilk bakışta
 * ele verirdi ve Next görsel iyileştirmesi de data URI üzerinde çalışmaz.
 * Bu yüzden her gömülü görsel public/images/ altına gerçek dosya olarak
 * yazılır, JSON'da sadece yol kalır.
 *
 * Site NESNESİ DEĞİŞTİRİLMEZ: studio'nun belleğindeki kayıt indirmeden
 * etkilenmemeli, kullanıcı düzenlemeye kaldığı yerden devam ediyor.
 */
export function externalizeImages(site) {
  const assets = {};
  const clone = JSON.parse(JSON.stringify(migrateToPages(site)));

  const translate = (src) => {
    const m = /^data:([^;,]+);base64,(.*)$/s.exec(src);
    if (!m) return null;
    const [, mime, b64] = m;
    const extension = EXTENSIONS[mime.toLowerCase()];
    if (!extension) throw new Error(`[export] desteklenmeyen görsel türü: ${mime}`);
    const name = `gorsel-${contentHash(b64)}.${extension}`;
    assets[`public/images/${name}`] = b64;
    return `/images/${name}`;
  };

  const walk = (value) => {
    if (Array.isArray(value)) return value.forEach(walk);
    if (!value || typeof value !== "object") return;
    for (const [key, v] of Object.entries(value)) {
      if (typeof v === "string" && v.startsWith("data:image/")) {
        const path = translate(v);
        if (path) value[key] = path;
      } else {
        walk(v);
      }
    }
  };

  allNodes(clone).forEach((n) => walk(n.props));
  walk(clone.meta);
  // Sayfanın kendi paylaşım görseli de dosyaya çıkıyor; yoksa site.json'da
  // base64 kalıyordu.
  for (const page of clone.pages ?? []) {
    if (typeof page.ogImage === "string" && page.ogImage.startsWith("data:image/")) {
      page.ogImage = translate(page.ogImage) ?? page.ogImage;
    }
  }

  // Kilit listesi EDİTÖR durumu — indirilen içerikte yeri yok.
  delete clone.locked;
  // Kendi blokları kendi dosyalarında (blocks/Custom/<Ad>.tsx); aynı kodun
  // ikinci kopyası site.json'da durursa hangisinin geçerli olduğu belirsizleşir.
  delete clone.custom;

  return { site: clone, assets };
}

/**
 * Site ikonu — tema renginden ve başlığın ilk harfinden üretilir.
 *
 * Çıktıda hiç ikon yoktu: tarayıcı /favicon.ico isteyip 404 alıyor ve sekmede
 * boş bir kâğıt simgesi duruyordu. İndirilen repoda görülen ilk şey bu.
 *
 * PNG değil SVG: export hem tarayıcıda hem Node'da (verify) çalışıyor ve
 * ikisinde ortak bir PNG kodlayıcı yok. Next `app/icon.svg` adını tanıyor
 * ama dokunma ikonunu yalnız PNG/JPG olarak tanıyor; Next'te dokunma ikonu
 * bu yüzden app/apple-icon.tsx ile build'de PNG çiziliyor. Astro'da
 * public/apple-touch-icon.svg kalıyor: iOS SVG dokunma ikonunu yok sayabilir,
 * README'de not düşülüyor.
 */
function iconSvg(letter, bg, fg, size, cornerRadius) {
  const safe = String(letter).replace(/[&<>"']/g, "");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">\n` +
    `  <rect width="${size}" height="${size}" rx="${cornerRadius}" fill="${bg}"/>\n` +
    `  <text x="50%" y="50%" dy="0.35em" text-anchor="middle" fill="${fg}"` +
    ` font-family="system-ui, -apple-system, Segoe UI, sans-serif"` +
    ` font-size="${Math.round(size * 0.58)}" font-weight="600">${safe}</text>\n` +
    `</svg>\n`
  );
}

const COLOR_KEYS = ["bg", "fg", "muted", "primary", "primaryFg", "border"];

/**
 * Elle yazılmış font yığını: harf, rakam, boşluk, virgül, tırnak, nokta, tire.
 * `;`, `{`, `}`, `<` gibi karakterler tokens.css'e kural ekleyebiliyordu.
 */
const FONT_STACK = /^[\p{L}\p{N} ,'"._-]+$/u;

/**
 * Tema değerleri CSS'e (tokens.css), SVG'ye (site ikonu) ve üretilen koda
 * giriyor. Editör ve şema yalnız geçerli renk bırakıyor; buraya geçersiz
 * değer ancak elle yazılmış bir JSON'la düşer. Kaçışlamak yerine reddediyoruz:
 * "white" ya da yarım bir hex yayında zaten yanlış görünürdü.
 */
function checkTheme(tokens) {
  const issues = [];
  for (const k of COLOR_KEYS) {
    const v = tokens?.colors?.[k];
    if (!validColor(v)) issues.push(`  · renk ${k}: ${JSON.stringify(v)} (#rgb ya da #rrggbb olmalı)`);
  }
  for (const slot of ["heading", "body"]) {
    const v = tokens?.font?.[slot];
    if (v === undefined || v === "" || isCatalogKey(v)) continue;
    if (typeof v !== "string" || !FONT_STACK.test(v)) {
      issues.push(`  · font ${slot}: ${JSON.stringify(v)} (katalog anahtarı ya da düz bir font yığını olmalı)`);
    }
  }
  if (issues.length) throw new Error(`[export] tema değerleri geçersiz:\n${issues.join("\n")}`);
}

/**
 * Sayfa adresleri dosya ve yol adı oluyor. Editör ve şema yalnız geçerli
 * adres bırakıyor; ayrılmış bir adres ("index", "404") Astro'da ana sayfanın
 * ya da "bulunamadı" sayfasının üstüne sessizce yazılırdı.
 */
function checkPages(pages, meta) {
  const issues = [];
  const seen = [];
  const code = secondLang(meta);
  // İkinci dilin sayfaları o dilin ana sayfasına dayanıyor (rota, menü, dil seçici).
  if (code && !(Array.isArray(pages) && pages.some((p) => p?.slug === code))) {
    issues.push(`  · ${JSON.stringify(code)}: ikinci dilin ana sayfası yok`);
  }
  for (const p of Array.isArray(pages) ? pages : []) {
    if (p?.slug !== HOME_PAGE) {
      const issue = slugIssue(p?.slug, seen, code);
      if (issue) issues.push(`  · ${JSON.stringify(p?.slug)}: ${issue}`);
    }
    seen.push(p?.slug);
  }
  if (issues.length) throw new Error(`[export] sayfa adresleri kullanılamaz:\n${issues.join("\n")}`);
}

/**
 * @param {object} rawSite
 * @param {object} bundle generated/files.mjs
 * @param {{ target?: "next" | "astro" }} [options] çıktı türü, varsayılan Next.js
 */
export function buildProjectFiles(rawSite, bundle, options = {}) {
  const {
    FILES,
    BLOCK_FILES,
    RESP_USAGE,
    DEPS,
    BLOCK_DEPS = {},
    PUBLIC_ASSETS = {},
    COMMENTS_EN = {},
  } = bundle;
  const target = options.target ?? "next";
  if (!TARGETS.includes(target)) throw new Error(`[export] bilinmeyen çıktı türü: ${target}`);
  const astro = target === "astro";
  const SHIPPED_LIB = astro ? bundle.SHIPPED_LIB_ASTRO : bundle.SHIPPED_LIB;
  const out = {};
  const locale = outputLang(rawSite.meta?.lang);
  const copyFile = (path) => translateComments(path, FILES[path], locale, COMMENTS_EN);

  // Tarayıcı deposundan geri getirilemeyen görsel ("kiln-img:" başvurusu)
  // çıktıya kırık yol olarak gitmesin. Editör bunu daha önce kendi dilinde
  // söylüyor; buraya ancak elle yazılmış bir çağrı düşer.
  const missing = new Set();
  JSON.stringify(rawSite, (_, v) => {
    if (typeof v === "string" && v.startsWith("kiln-img:")) missing.add(v);
    return v;
  });
  if (missing.size) {
    throw new Error(
      `[export] ${missing.size} görsel tarayıcı deposundan geri getirilemedi — yeniden yükle ya da kaldır`,
    );
  }

  checkTheme(rawSite.tokens);
  checkPages(migrateToPages(rawSite)?.pages, rawSite.meta);

  // Gömülü görseller ÖNCE dosyaya çıkarılır: bundan sonraki her adım
  // (alt denetimi, content/page.json, yerel varlık toplama) yolu görür,
  // base64'ü değil.
  const { site, assets: embeddedAssets } = externalizeImages(rawSite);
  /** base64 içerik — zip'e ikili olarak yazılır. */
  const assets = { ...embeddedAssets };

  /*
    Kendi blokları: kaynak olduğu gibi blocks/Custom/<Ad>.tsx olur.
    Editör kaydederken aynı denetimden geçiriyor; buraya hatalı bir blok
    ancak elle yazılmış bir JSON'la düşer. Derlenmeyecek proje indirilmesin.
  */
  const custom = customBlocks(rawSite);
  const customNames = [...custom.keys()].sort();
  const customErrors = [];
  for (const [name, sourceText] of custom) {
    const { errors } = checkCustomBlock(sourceText, Object.keys(BLOCK_FILES));
    for (const h of errors) {
      customErrors.push(`  · ${name}: ${h.code}${h.detail ? ` (${h.detail})` : ""}${h.line ? ` satır ${h.line}` : ""}`);
    }
  }
  if (customErrors.length) {
    throw new Error(`[export] kendi bloklarında hata var:\n${customErrors.join("\n")}`);
  }
  const respUsage = { ...RESP_USAGE };
  for (const [name, sourceText] of custom) respUsage[name] = customRespUsage(sourceText).usage;

  const usedTypes = [...new Set(allNodes(site).map((n) => n.type))].sort();
  if (usedTypes.length === 0) {
    throw new Error("[export] sitede hiç blok yok");
  }
  // Boş sayfa yayına boş bir HTML olarak çıkardı; hangi sayfa olduğunu söyle.
  const emptyPages = site.pages.filter((p) => p.nodes.length === 0);
  if (emptyPages.length) {
    throw new Error(
      `[export] ${emptyPages.length} sayfada hiç blok yok: ${emptyPages.map((p) => pagePath(p.slug)).join(", ")}`,
    );
  }
  for (const type of usedTypes) {
    if (!BLOCK_FILES[type] && !custom.has(type)) {
      throw new Error(`[export] bilinmeyen blok tipi: ${type}`);
    }
  }

  // 0. alt metni boş görselle export edilmez (kural 7).
  //    Şema alt'ı zorunlu tutuyor ama boş dizeyi geçiriyordu; kırık
  //    erişilebilirlikle site yayına çıkmasın diye burada duruyoruz.
  const missingAlt = [];
  const findImages = (value, block) => {
    if (Array.isArray(value)) return value.forEach((d) => findImages(d, block));
    if (!value || typeof value !== "object") return;
    // `src` taşıyan her nesne görsel; alt anahtarı hiç olmayan görsel de
    // denetleniyor (eskiden yalnızca "alt" anahtarı olanlara bakılıyordu).
    if (typeof value.src === "string") {
      // Adresi boş görsel = görsel YOK; Media yer tutucu basıyor, <img> çıkmıyor.
      // Boş alt orada doğru cevap — kural 7 yalnızca gerçekten basılan
      // görseller için geçerli. Aksi halde görselsiz blok export'u kilitliyor.
      if (value.src.trim() && !String(value.alt ?? "").trim()) {
        missingAlt.push({ block, src: value.src });
      }
    }
    // sources: aynı görselin küçük sürümleri ({ w, src }); alt metni ana görselde.
    Object.entries(value).forEach(([k, d]) => k !== "sources" && findImages(d, block));
  };
  for (const page of site.pages) {
    for (const node of page.nodes) {
      findImages(node.props, page.slug === HOME_PAGE ? node.type : `${pagePath(page.slug)} · ${node.type}`);
    }
  }
  if (missingAlt.length) {
    throw new Error(
      `[export] ${missingAlt.length} görselin alt metni boş — düzeltmeden dışa aktarılamaz:\n` +
        missingAlt.map((g) => `  · ${g.block}: ${g.src}`).join("\n"),
    );
  }

  // 1. Sadece kullanılan bloklar — olduğu gibi kopya
  for (const type of usedTypes) {
    const path = BLOCK_FILES[type];
    if (path) out[path] = copyFile(path);
  }
  // Kendi blokları hepsi, kullanıcının yazdığı gibi (yorumlar çevrilmez).
  for (const [name, sourceText] of custom) out[customBlockFile(name)] = sourceText;

  // 2. Kayıt defteri kullanılanlarla yeniden üretilir
  out["blocks/index.ts"] = renderRegistry(usedTypes, BLOCK_FILES, locale, customNames);

  // 3. lib — olduğu gibi kopya. Liste elle tutulmuyor: bundle.mjs blokların
  //    ve şablonların import'larını izleyip çıkarıyor (scripts/shipped-files.mjs).
  if (!Array.isArray(SHIPPED_LIB) || SHIPPED_LIB.length === 0) {
    throw new Error(
      `[export] pakette ${astro ? "SHIPPED_LIB_ASTRO" : "SHIPPED_LIB"} yok — npm run dev/build bundle.mjs'i yeniden koşturur`,
    );
  }
  for (const path of SHIPPED_LIB) {
    if (!FILES[path]) throw new Error(`[export] pakette yok: ${path}`);
    out[path] = copyFile(path);
  }

  // 4. İçerik — bütün sayfalar tek dosyada; rotalar oradan okuyor.
  out["content/site.json"] = JSON.stringify(site, null, 2) + "\n";

  // 5. Token'lar + fontlar
  // tokenVars'a resolveFont VERİLMİYOR: --font-heading/--font-body'yi
  // next/font <html> üzerinde tanımlıyor, burada da basarsak çakışırlar.
  const fonts = astro ? fontPlanAstro(site.tokens) : fontPlan(site.tokens);
  out[astro ? "src/styles/tokens.css" : "app/tokens.css"] = renderTokensCss(site.tokens, fonts.cssVars, locale);

  // 6. Şablonlar
  const respClasses = collectRespClasses(site, respUsage);
  const sourceInline = respClasses.length
    ? `@source inline("${respClasses.join(" ")}");`
    : GENERATED[locale].noSpacing;

  // Sadece KULLANILAN blokların npm bağımlılıkları eklenir. Carousel yoksa
  // embla çıktının package.json'ına girmez — kullanılmayan bağımlılık
  // taşımak "temiz çıktı" iddiasını doğrudan çürütürdü.
  const dev = DEPS.devDependencies;
  const dependencies = astro
    ? {
        ...ASTRO_PACKAGES,
        "@tailwindcss/vite": dev.tailwindcss,
        react: DEPS.dependencies.react,
        "react-dom": DEPS.dependencies["react-dom"],
        tailwindcss: dev.tailwindcss,
      }
    : { ...DEPS.dependencies };
  for (const type of usedTypes) {
    Object.assign(dependencies, BLOCK_DEPS[type] ?? {});
  }
  const sortKeys = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));
  const sortedDeps = sortKeys(dependencies);
  const devDependencies = astro
    ? sortKeys({
        "@types/node": dev["@types/node"],
        "@types/react": dev["@types/react"],
        "@types/react-dom": dev["@types/react-dom"],
        typescript: dev.typescript,
      })
    : dev;

  const colors = site.tokens?.colors ?? {};
  // Sitenin dilinde büyük harf: Türkçede "istanbul" -> "İ", "I" değil.
  // [...]: emoji gibi iki parçalı karakter yarıdan bölünmesin.
  const initial = ([...site.meta.title.trim()][0] ?? "K").toLocaleUpperCase(locale === "tr" ? "tr" : "en");

  /**
   * README'deki blok listesi.
   *
   * Repo'yu açan kişi blocks/ altında ne olduğunu dosya adlarından tahmin
   * etmek zorunda kalmasın. Metinler lib/block-info.mjs'te — studio'nun
   * çekmecesinde gösterdiği açıklamaların aynısı, ikinci bir kopya yok.
   */
  const blockList = [
    ...usedTypes
      .filter((t) => BLOCK_FILES[t])
      .map((t) => `- **${t}** — ${BLOCK_DESCRIPTIONS[t]?.[locale] ?? ""} \`blocks/${BLOCK_FILES[t].split("/")[1]}/\``),
    ...customNames.map(
      (t) => `- **${t}** — ${locale === "tr" ? "kendi bloğun" : "your own block"} \`${customBlockFile(t)}\``,
    ),
  ].join("\n");

  const code = secondLang(site.meta);
  /** README'deki sayfa listesi ve dosya ağacındaki [slug] satırı. */
  const pageList = site.pages
    .map((p) => {
      const hidden = p.noindex ? (locale === "tr" ? " (arama motorlarından gizli)" : " (hidden from search engines)") : "";
      const postNote = p.post && p.slug ? (locale === "tr" ? ` (blog yazısı, ${p.post.date})` : ` (blog post, ${p.post.date})`) : "";
      const langSuffix = code ? ` (${pageLang(p.slug, site.meta)})` : "";
      return `- **${p.title}** — \`${pagePath(p.slug)}\`${langSuffix}${postNote}${hidden}`;
    })
    .join("\n");
  /** Sitede blog yazısı varsa README'nin "Sayfalar" bölümüne bir not. */
  const postNote = site.pages.some((p) => p.post && p.slug)
    ? locale === "tr"
      ? "\n\nBlog yazısı, `post: { \"date\": \"YYYY-AA-GG\" }` alanı olan sıradan bir sayfadır. Başlığı sayfanın `title`'ı, özeti `description`'ı, kapağı `PostHeader` bloğunun `cover`'ı. Blog yazıları bloğu (`BlogList`) bu yazıları en yenisi üstte listeler; yeni yazı için listeye böyle bir sayfa eklemeniz yeter."
      : "\n\nA blog post is an ordinary page with a `post: { \"date\": \"YYYY-MM-DD\" }` field. Its title is the page's `title`, its summary the `description`, its cover the `cover` of its `PostHeader` block. The blog list block (`BlogList`) lists these posts, newest first; to publish a new one, add such a page to the list."
    : "";
  /**
   * README'nin "sayfa eklemek" paragrafı. Tek sayfalık projede [slug] rotası
   * yazılmıyor (COK_SAYFA_SABLONLARI): listeye kayıt eklemek 404 verirdi.
   * O projede sayfa Kiln'de eklenip proje yeniden indiriliyor.
   */
  const addPageNote =
    site.pages.length > 1
      ? locale === "tr"
        ? "Yeni sayfa eklemek için listeye bir kayıt daha yazın ve üst menüdeki\n`links` listesine `/adres` bağlantısını ekleyin. Menü ve alt bilgi her\nsayfada ayrı bir kayıt olarak durur; değiştirdiğinizde hepsini güncelleyin."
        : "To add a page, add another entry to the list and a `/address` link to the\nheader's `links`. The header and footer are stored once per page; when you\nchange them, update every copy."
      : locale === "tr"
        ? "Bu proje tek sayfa olarak indirildi, bu yüzden ana sayfa dışındaki\nadresler için rota dosyası yok: listeye kayıt eklerseniz o adres 404 verir.\nYeni sayfa için projenin zip'ini ya da `content/site.json` dosyasını Kiln'de\niçe aktarın, sayfayı orada ekleyin ve projeyi yeniden indirin; öteki\nsayfaların rotası o zaman projeye gelir."
        : "This project was downloaded with a single page, so it has no route for\naddresses other than the home page: an entry added to the list would give a\n404. To add a page, import the project's zip or `content/site.json` into\nKiln, add the page there and download the project again; the route for the\nother pages then comes with it.";
  /** İki dilli sitede "sayfa eklemek" paragrafının sonuna: ikinci dilin adres kuralı. */
  const secondLangNote = code
    ? locale === "tr"
      ? `\n\nİkinci dilin (${code}) sayfalarının adresi \`"${code}/adres"\` (ana sayfası \`"${code}"\`). Bir sayfanın çevirisi \`translationOf\` alanında çevirdiği sayfanın adresini taşır; dil seçici ve hreflang bağlantıları bu bağdan kuruluyor. Çevirisi olmayan sayfada dil seçici öteki dilin ana sayfasına gider.`
      : `\n\nPages in the second language (${code}) have addresses like \`"${code}/address"\` (its home page is \`"${code}"\`). A translated page names the page it translates in its \`translationOf\` field; the language switch and the hreflang links are built from that. On a page without a translation, the language switch goes to the other language's home page.`
    : "";
  const otherPages = locale === "tr" ? "diğer sayfalar, her biri kendi adresinde" : "the other pages, each at its own address";
  const secondLangPages = code ? site.pages.filter((p) => isInSecondLang(p.slug, code)) : [];
  const primaryCount = site.pages.length - secondLangPages.length;
  const secondLangName = code ? (locale === "tr" ? `${code} sayfaları (ikinci dil)` : `the ${code} pages (second language)`) : "";
  const tr = locale === "tr";
  /*
    Next'in dosya ağacı: tek dilli sitede kök düzen app/layout.tsx; iki
    dillide her dil kendi rota grubunda, ortak kabuk app/kok.tsx'te.
  */
  const nextTree = code
    ? [
        `  kok.tsx        ${tr ? "JSON-LD, <html>, global stiller (iki dil için tek)" : "JSON-LD, <html>, global styles (shared by both languages)"}`,
        `  (site)/        ${tr ? `sitenin dili: layout.tsx (<html lang>), page.tsx (ana sayfa)` : `the site's language: layout.tsx (<html lang>), page.tsx (home page)`}`,
        ...(primaryCount > 1 ? [`  (site)/[slug]/ ${otherPages}`] : []),
        `  ${`(${code})/${code}/`.padEnd(15)}${secondLangName}: ${tr ? `ana sayfa /${code}, ötekiler /${code}/adres` : `home page /${code}, the others /${code}/address`}`,
        `  global-not-found.tsx  ${tr ? "bulunamayan adres (404)" : "page not found (404)"}`,
      ].join("\n") + "\n"
    : [
        `  layout.tsx     ${tr ? "JSON-LD, <html lang>, global stiller" : "JSON-LD, <html lang>, global styles"}`,
        `  page.tsx       ${tr ? "ana sayfa: metadata + render" : "home page: metadata + render"}`,
        ...(site.pages.length > 1 ? [`  [slug]/page.tsx ${otherPages}`] : []),
      ].join("\n") + "\n";
  const routeLine = !astro
    ? nextTree
    : code
      ? `${primaryCount > 1 ? `  pages/[slug].astro      ${otherPages}\n` : ""}  pages/${code}/          ${secondLangName}\n`
      : site.pages.length > 1
        ? `  pages/[slug].astro      ${otherPages}\n`
        : "";

  /*
    Astro'da sayfa düz HTML; tarayıcıda çalışması gereken blok ("use client"
    yazan, bugün yalnızca Carousel) client:visible ile ayrıca çiziliyor.
    Astro bu yönergeyi yalnızca adıyla import edilmiş bileşende tanıyor,
    kayıt defterinden gelen değişkende değil.
  */
  const islands = astro
    ? usedTypes.filter((t) => BLOCK_FILES[t] && /^\s*["']use client["'];?\s*$/m.test(FILES[BLOCK_FILES[t]]))
    : [];
  const islandImports = islands
    .map((t) => `import { ${t} } from "@/${BLOCK_FILES[t].replace(/\.tsx$/, "")}";\n`)
    .join("");
  const islandBranches = islands
    .map(
      (t) =>
        `n.type === "${t}" ? <${t} id={n.id} {...n.props} {...ekProplar(n.type)} lang={lang} client:visible /> : `,
    )
    .join("");

  const shortTitle = shortName(site.meta.title);
  const vars = {
    name: slugify(site.meta.title),
    blockList: blockList,
    pageList: pageList,
    postNote: postNote,
    addPageNote: addPageNote + secondLangNote,
    routeTree: routeLine,
    layoutFile: code ? "app/kok.tsx" : "app/layout.tsx",
    title: site.meta.title,
    // Üretilen TS koduna giden değerler JSON dizgesi olarak yazılır: başlıkta
    // tırnak ya da açıklamada satır sonu derlemeyi kırmasın, kötü niyetli bir
    // JSON `next build` sırasında kod çalıştıramasın.
    titleJs: JSON.stringify(site.meta.title),
    // Editörde girilen yayın adresi; yoksa yer tutucu. Ortam değişkeni
    // tanımlıysa üretilen kod onu tercih ediyor.
    siteUrl: siteUrl(site.meta.url) ?? EXAMPLE_URL,
    siteUrlJs: JSON.stringify(siteUrl(site.meta.url) ?? EXAMPLE_URL),
    shortTitleJs: JSON.stringify(shortTitle),
    descriptionJs: JSON.stringify(site.meta.description ?? ""),
    bgColorJs: JSON.stringify(colors.bg ?? "#ffffff"),
    primaryColorJs: JSON.stringify(colors.primary ?? "#111111"),
    fgColorJs: JSON.stringify(colors.fg ?? "#111111"),
    mutedColorJs: JSON.stringify(colors.muted ?? "#666666"),
    primaryFgColorJs: JSON.stringify(colors.primaryFg ?? "#ffffff"),
    iconLetterJs: JSON.stringify(initial),
    dependencies: jsonBlock(sortedDeps, 2),
    devDependencies: jsonBlock(devDependencies, 2),
    sourceInline,
    // Sayfa şablonlarının hangi dili çizdiği. Tek dilli sitede hep sitenin dili.
    homeSlugJs: JSON.stringify(HOME_PAGE),
    // Birincil dil varsayılan: tek dilli çıktıda kod sitenin diline bakmıyor.
    routeLang: "",
    routeLangTail: "",
    langAttr: "",
    // Tek dilli Next çıktısında kök düzen app/layout.tsx; iki dillide her
    // dilin kendi düzeni var ve ortak kabuk app/kok.tsx'te.
    rootLayout: code
      ? ""
      : "\nexport default function RootLayout({ children }: { children: ReactNode }) {\n  return <KokDuzen>{children}</KokDuzen>;\n}\n",
    notFoundImport: code ? 'import { KokDuzen } from "./kok";\n' : "",
    notFoundOpen: code ? "<KokDuzen>" : "<>",
    notFoundClose: code ? "</KokDuzen>" : "</>",
    nextConfig: code ? "{ experimental: { globalNotFound: true } }" : "{}",
    ...(astro
      ? {
          fontProviderImport: fonts.fontProviderImport,
          fontConfig: fonts.fontConfig,
          fontComponentImport: fonts.fontComponentImport,
          fontTags: fonts.fontTags,
          islandImports: islandImports,
          islandBranches: islandBranches,
        }
      : { fontImport: fonts.fontImport, fontDeclarations: fonts.fontDeclarations }),
  };

  // Site ikonları — Next app/ altındaki bu adları kendisi tanıyor; Astro'da
  // public/ altında, <head>'deki bağlantılarla.
  // Next'in dokunma ikonu app/apple-icon.tsx: build'de PNG olarak çiziliyor.
  out[astro ? "public/favicon.svg" : "app/icon.svg"] = iconSvg(
    initial,
    colors.primary ?? "#111111",
    colors.primaryFg ?? "#ffffff",
    64,
    12,
  );
  if (astro) {
    out["public/apple-touch-icon.svg"] = iconSvg(initial, colors.primary ?? "#111111", colors.primaryFg ?? "#ffffff", 180, 36);
  }

  const write = (sharedPath, outPath, extra = {}) => {
    const tplPath = LANG_TEMPLATE[locale]?.[sharedPath] ?? sharedPath;
    if (!FILES[tplPath]) throw new Error(`[export] şablon yok: ${tplPath}`);
    out[outPath] = render(copyFile(tplPath), { ...vars, ...extra });
  };
  // Tek dilli sitede [slug] rotası ana sayfa dışında sayfa varsa; iki dilli
  // sitede her dil için ayrı ayrı (dilin ana sayfası dışında sayfası varsa).
  const templates = astro
    ? { ...ASTRO_TEMPLATE_MAP, ...(primaryCount > 1 ? ASTRO_MULTI_PAGE_TEMPLATES : {}) }
    : { ...TEMPLATE_MAP, ...(primaryCount > 1 ? MULTI_PAGE_TEMPLATES : {}) };
  if (code && !astro) {
    for (const path of Object.keys(BILINGUAL_MOVES)) delete templates[path];
    for (const path of Object.keys(MULTI_PAGE_TEMPLATES)) delete templates[path];
  }
  for (const [sharedPath, outPath] of Object.entries(templates)) write(sharedPath, outPath);

  if (code) {
    const langs = [
      { lang: site.meta.lang, home: HOME_PAGE, folder: "", num: primaryCount },
      { lang: code, home: code, folder: `${code}/`, num: secondLangPages.length },
    ];
    for (const d of langs) {
      const extra = d.folder
        ? {
            homeSlugJs: JSON.stringify(d.home),
            routeLang: JSON.stringify(d.lang),
            routeLangTail: `, ${JSON.stringify(d.lang)}`,
            langAttr: ` lang=${JSON.stringify(d.lang)}`,
          }
        : {};
      if (astro) {
        // Birincil dilin dosyaları yukarıda yazıldı; ikinci dil kendi klasöründe.
        if (!d.folder) continue;
        write("template/astro/src/pages/index.astro.tpl", `src/pages/${d.folder}index.astro`, extra);
        if (d.num > 1) write("template/astro/src/pages/[slug].astro.tpl", `src/pages/${d.folder}[slug].astro`, extra);
        continue;
      }
      /*
        Next'te <html lang> kök düzende ve kök düzen tek değer taşıyor. Her
        dil kendi rota grubunda ("(site)", "(en)") kendi kök düzenini alıyor;
        gruplar adrese girmiyor. Bulunamayan adres iki grubun da dışında,
        app/global-not-found.tsx'te.
      */
      const group = `app/(${d.folder ? code : MAIN_GROUP})/${d.folder}`;
      const rootGroup = `app/(${d.folder ? code : MAIN_GROUP})/`;
      write("template/app/dil-layout.tsx.tpl", `${rootGroup}layout.tsx`, extra);
      write("template/app/page.tsx.tpl", `${group}page.tsx`, extra);
      write("template/app/opengraph-image.tsx.tpl", `${group}opengraph-image.tsx`, extra);
      if (d.num > 1) {
        write("template/app/[slug]/page.tsx.tpl", `${group}[slug]/page.tsx`, extra);
        write("template/app/[slug]/opengraph-image.tsx.tpl", `${group}[slug]/opengraph-image.tsx`, extra);
      }
    }
    if (!astro) {
      write("template/app/layout.tsx.tpl", "app/kok.tsx");
      write("template/app/not-found.tsx.tpl", "app/global-not-found.tsx");
    }
  }

  // 7. Referans verilen yerel varlıklar
  for (const ref of collectLocalAssets(site)) {
    const key = `public${ref}`;
    if (PUBLIC_ASSETS[key]) assets[key] = PUBLIC_ASSETS[key];
    // Bulunamayanlar sessizce atlanır: kullanıcı kendi sunucusundaki bir
    // yola işaret ediyor olabilir, bu bizim bileceğimiz şey değil.
  }

  return { files: out, assets };
}

/**
 * JSZip yapıcısı dışarıdan geliyor — bu dosya bağımlılık taşımasın.
 *
 * @param {object} site
 * @param {object} bundle
 * @param {any} JSZip
 * @param {{ target?: "next" | "astro" }} [options]
 */
export function buildZip(site, bundle, JSZip, options = {}) {
  const { files, assets } = buildProjectFiles(site, bundle, options);
  const zip = new JSZip();

  for (const [path, content] of Object.entries(files)) {
    zip.file(path, content);
  }
  for (const [path, base64] of Object.entries(assets)) {
    zip.file(path, base64, { base64: true });
  }

  return zip;
}

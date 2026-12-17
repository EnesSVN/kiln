import { BLOK_ACIKLAMA } from "./block-info.mjs";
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
  OZEL_KLASOR,
  ozelBlokDenetle,
  ozelBlokDosyasi,
  ozelBloklar,
  ozelRespKullanimi,
} from "./ozel-blok-core.mjs";
import { ANA_SAYFA, ikinciDil, ikinciDildeMi, sayfaDili, sayfaYolu, sayfalaraTasi, slugKes, slugSorunu, tumDugumler } from "./pages-core.mjs";
import { SCALE, nearestStep } from "./scale.mjs";
import { gecerliRenk, tokenCss } from "./tokens-core.mjs";
import { siteAdresi } from "./site-adresi.mjs";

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
const COK_SAYFA_SABLONLARI = {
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
const IKI_DILDE_TASINAN = {
  "template/app/layout.tsx.tpl": "app/kok.tsx",
  "template/app/page.tsx.tpl": "app/(site)/page.tsx",
  "template/app/opengraph-image.tsx.tpl": "app/(site)/opengraph-image.tsx",
  "template/app/not-found.tsx.tpl": "app/global-not-found.tsx",
};

/**
 * Sitenin dilindeki sayfaların rota grubu. Adı dilden bağımsız: kod her
 * dilde aynı kalsın (verify:export yorumsuz kodu dosya dosya karşılaştırıyor).
 */
const ANA_GRUP = "site";

const ASTRO_COK_SAYFA_SABLONLARI = {
  "template/astro/src/pages/[slug].astro.tpl": "src/pages/[slug].astro",
};

/**
 * Astro çıktısının kendi paketleri. Studio bunları kurmuyor, sürümleri
 * burada; `npm run verify:export -- --astro` her seferinde bu sürümleri
 * kurup derlediği için kırılan bir güncelleme CI'da görünür.
 * Tailwind'in Vite eklentisi tailwindcss ile aynı sürümde tutuluyor.
 */
const ASTRO_PAKETLERI = {
  astro: "^7.5.2",
  "@astrojs/react": "^7.1.10",
};

/** Çıktı türleri. Varsayılan Next.js. */
export const HEDEFLER = ["next", "astro"];

/**
 * İndirilen projenin dili: README ve yorumlar.
 *
 * site.meta.lang "tr" ya da "tr-TR" ise Türkçe, başka her dilde (boş dahil)
 * İngilizce. Kiln'i deneyenlerin çoğu Türkçe bilmiyor; Almanca bir siteyi
 * indiren kişi Türkçe yorumdan çok İngilizceden yararlanır.
 */
export function ciktiDili(lang) {
  return String(lang ?? "").toLowerCase().split("-")[0] === "tr" ? "tr" : "en";
}

/** Dile göre şablon karşılıkları. Listede olmayan şablon iki dilde ortak. */
const DIL_SABLONU = {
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
function yorumlariCevir(yol, metin, dil, commentsEn) {
  const degisiklikler = dil === "en" ? commentsEn?.[yol] : null;
  if (!degisiklikler) return metin;
  let out = metin;
  for (const [bas, son, yeni] of [...degisiklikler].sort((a, b) => b[0] - a[0])) {
    out = out.slice(0, bas) + yeni + out.slice(son);
  }
  return out;
}

/** Kodun içinde üretilen yorumlar — şablonda değil burada yazıldıkları için. */
const URETILEN = {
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
export const ORNEK_ADRES = "https://example.com";

// siteAdresi ayrı dosyada: editör onu kullanıyor ama dışa aktarma kodunun
// tamamını açılışta yüklememeli (lib/site-adresi.mjs).
export { siteAdresi };

/** Zip'in ve package.json'un adı: "Kepenk Atölyesi" -> "kepenk-atolyesi". */
export function slugify(title) {
  return slugKes(title, 60) || "site";
}

/**
 * Ana ekrandaki kısa ad: başlığın "|", "—" ya da boşluklu tireden önceki
 * kısmı. Yalın tire bölmüyor: "Ali-Usta Kebap" "Ali" olmasın.
 */
export const KISA_AD_AYRACI = /\s*(?:\||[\u2014\u2013]|\s-\s)\s*/;
export function kisaAd(baslik) {
  return baslik.split(KISA_AD_AYRACI)[0].trim().slice(0, 24) || baslik;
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
  const site = sayfalaraTasi(rawSite);

  for (const node of tumDugumler(site)) {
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
  const site = sayfalaraTasi(rawSite);

  const visit = (value) => {
    if (typeof value === "string") {
      if (value.startsWith("/") && /\.[a-z0-9]{2,5}$/i.test(value)) refs.add(value);
      return;
    }
    if (Array.isArray(value)) return value.forEach(visit);
    if (value && typeof value === "object") return Object.values(value).forEach(visit);
  };

  tumDugumler(site).forEach((n) => visit(n.props));
  visit(site.meta.ogImage);
  site.pages.forEach((p) => visit(p.ogImage));

  return [...refs].sort();
}

/**
 * blocks/index.ts. Kendi blokları (ozelAdlar) varsayılan dışa aktarımla
 * yazılıyor; kullanılmasalar da kayıtlı: proje sahibi onları site.json'a
 * elle ekleyebilsin.
 */
function renderRegistry(usedTypes, blockFiles, dil, ozelAdlar = []) {
  const yerlesik = usedTypes.filter((t) => blockFiles[t]);
  const imports = [
    ...yerlesik.map((t) => {
      const rel = blockFiles[t].replace(/^blocks\//, "").replace(/\.tsx$/, "");
      return `import { ${t} } from "./${rel}";`;
    }),
    ...ozelAdlar.map((t) => `import ${t} from "./${OZEL_KLASOR.replace(/^blocks\//, "")}/${t}";`),
  ].join("\n");

  const hepsi = [...yerlesik, ...ozelAdlar];
  const named = hepsi.join(", ");
  const entries = hepsi.map((t) => `  ${t},`).join("\n");

  return `${imports}

export { ${named} };

${URETILEN[dil].registry}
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
  const dizi = (liste) => `[${liste.map((x) => JSON.stringify(x)).join(", ")}]`;
  const cssVars = {};
  const aileler = [];
  for (const slot of ["heading", "body"]) {
    const value = tokens.font?.[slot];
    if (isCatalogKey(value)) aileler.push({ slot, ...FONT_CATALOG[value], fallback: fallbackList(value) });
    else cssVars[`--font-${slot}`] = value || SYSTEM_STACK;
  }
  if (!aileler.length) {
    return { cssVars, fontProviderImport: "", fontConfig: "", fontComponentImport: "", fontTags: "" };
  }
  const girdiler = aileler
    .map(
      (a) =>
        "    {\n" +
        "      provider: fontProviders.google(),\n" +
        `      name: ${JSON.stringify(a.label)},\n` +
        `      cssVariable: "--font-${a.slot}",\n` +
        `      subsets: ${dizi(FONT_SUBSETS)},\n` +
        `      weights: ${dizi([a.weights])},\n` +
        `      fallbacks: ${dizi(a.fallback)},\n` +
        "    },\n",
    )
    .join("");
  return {
    cssVars,
    fontProviderImport: ", fontProviders",
    fontConfig: `  fonts: [\n${girdiler}  ],\n`,
    fontComponentImport: 'import { Font } from "astro:assets";\n',
    fontTags: aileler.map((a) => `    <Font cssVariable="--font-${a.slot}" preload />\n`).join(""),
  };
}

function renderTokensCss(tokens, extraVars, dil) {
  // resolveFont VERİLMİYOR: --font-heading/--font-body'yi next/font <html>
  // üzerinde tanımlıyor, burada da basarsak çakışırlar.
  return `${URETILEN[dil].tokens}
${tokenCss(tokens, ":root", { extraVars })}

${URETILEN[dil].theme}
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
const UZANTI = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/svg+xml": "svg",
};

/** Kısa, kararlı içerik damgası — aynı görsel iki kez yazılmasın diye. */
function damga(metin) {
  let h = 0x811c9dc5;
  for (let i = 0; i < metin.length; i++) {
    h ^= metin.charCodeAt(i);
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
  const kopya = JSON.parse(JSON.stringify(sayfalaraTasi(site)));

  const cevir = (src) => {
    const m = /^data:([^;,]+);base64,(.*)$/s.exec(src);
    if (!m) return null;
    const [, mime, b64] = m;
    const uzanti = UZANTI[mime.toLowerCase()];
    if (!uzanti) throw new Error(`[export] desteklenmeyen görsel türü: ${mime}`);
    const ad = `gorsel-${damga(b64)}.${uzanti}`;
    assets[`public/images/${ad}`] = b64;
    return `/images/${ad}`;
  };

  const gez = (deger) => {
    if (Array.isArray(deger)) return deger.forEach(gez);
    if (!deger || typeof deger !== "object") return;
    for (const [anahtar, v] of Object.entries(deger)) {
      if (typeof v === "string" && v.startsWith("data:image/")) {
        const yol = cevir(v);
        if (yol) deger[anahtar] = yol;
      } else {
        gez(v);
      }
    }
  };

  tumDugumler(kopya).forEach((n) => gez(n.props));
  gez(kopya.meta);
  // Sayfanın kendi paylaşım görseli de dosyaya çıkıyor; yoksa site.json'da
  // base64 kalıyordu.
  for (const sayfa of kopya.pages ?? []) {
    if (typeof sayfa.ogImage === "string" && sayfa.ogImage.startsWith("data:image/")) {
      sayfa.ogImage = cevir(sayfa.ogImage) ?? sayfa.ogImage;
    }
  }

  // Kilit listesi EDİTÖR durumu — indirilen içerikte yeri yok.
  delete kopya.locked;
  // Kendi blokları kendi dosyalarında (blocks/Custom/<Ad>.tsx); aynı kodun
  // ikinci kopyası site.json'da durursa hangisinin geçerli olduğu belirsizleşir.
  delete kopya.custom;

  return { site: kopya, assets };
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
function iconSvg(harf, bg, fg, boyut, yuvarlaklik) {
  const guvenli = String(harf).replace(/[&<>"']/g, "");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${boyut} ${boyut}" width="${boyut}" height="${boyut}">\n` +
    `  <rect width="${boyut}" height="${boyut}" rx="${yuvarlaklik}" fill="${bg}"/>\n` +
    `  <text x="50%" y="50%" dy="0.35em" text-anchor="middle" fill="${fg}"` +
    ` font-family="system-ui, -apple-system, Segoe UI, sans-serif"` +
    ` font-size="${Math.round(boyut * 0.58)}" font-weight="600">${guvenli}</text>\n` +
    `</svg>\n`
  );
}

const RENK_ANAHTARLARI = ["bg", "fg", "muted", "primary", "primaryFg", "border"];

/**
 * Elle yazılmış font yığını: harf, rakam, boşluk, virgül, tırnak, nokta, tire.
 * `;`, `{`, `}`, `<` gibi karakterler tokens.css'e kural ekleyebiliyordu.
 */
const FONT_YIGINI = /^[\p{L}\p{N} ,'"._-]+$/u;

/**
 * Tema değerleri CSS'e (tokens.css), SVG'ye (site ikonu) ve üretilen koda
 * giriyor. Editör ve şema yalnız geçerli renk bırakıyor; buraya geçersiz
 * değer ancak elle yazılmış bir JSON'la düşer. Kaçışlamak yerine reddediyoruz:
 * "white" ya da yarım bir hex yayında zaten yanlış görünürdü.
 */
function temaDenetle(tokens) {
  const sorunlar = [];
  for (const k of RENK_ANAHTARLARI) {
    const v = tokens?.colors?.[k];
    if (!gecerliRenk(v)) sorunlar.push(`  · renk ${k}: ${JSON.stringify(v)} (#rgb ya da #rrggbb olmalı)`);
  }
  for (const slot of ["heading", "body"]) {
    const v = tokens?.font?.[slot];
    if (v === undefined || v === "" || isCatalogKey(v)) continue;
    if (typeof v !== "string" || !FONT_YIGINI.test(v)) {
      sorunlar.push(`  · font ${slot}: ${JSON.stringify(v)} (katalog anahtarı ya da düz bir font yığını olmalı)`);
    }
  }
  if (sorunlar.length) throw new Error(`[export] tema değerleri geçersiz:\n${sorunlar.join("\n")}`);
}

/**
 * Sayfa adresleri dosya ve yol adı oluyor. Editör ve şema yalnız geçerli
 * adres bırakıyor; ayrılmış bir adres ("index", "404") Astro'da ana sayfanın
 * ya da "bulunamadı" sayfasının üstüne sessizce yazılırdı.
 */
function sayfalariDenetle(pages, meta) {
  const sorunlar = [];
  const gorulen = [];
  const kod = ikinciDil(meta);
  // İkinci dilin sayfaları o dilin ana sayfasına dayanıyor (rota, menü, dil seçici).
  if (kod && !(Array.isArray(pages) && pages.some((p) => p?.slug === kod))) {
    sorunlar.push(`  · ${JSON.stringify(kod)}: ikinci dilin ana sayfası yok`);
  }
  for (const p of Array.isArray(pages) ? pages : []) {
    if (p?.slug !== ANA_SAYFA) {
      const sorun = slugSorunu(p?.slug, gorulen, kod);
      if (sorun) sorunlar.push(`  · ${JSON.stringify(p?.slug)}: ${sorun}`);
    }
    gorulen.push(p?.slug);
  }
  if (sorunlar.length) throw new Error(`[export] sayfa adresleri kullanılamaz:\n${sorunlar.join("\n")}`);
}

/**
 * @param {object} rawSite
 * @param {object} bundle generated/files.mjs
 * @param {{ hedef?: "next" | "astro" }} [secenek] çıktı türü, varsayılan Next.js
 */
export function buildProjectFiles(rawSite, bundle, secenek = {}) {
  const {
    FILES,
    BLOCK_FILES,
    RESP_USAGE,
    DEPS,
    BLOCK_DEPS = {},
    PUBLIC_ASSETS = {},
    COMMENTS_EN = {},
  } = bundle;
  const hedef = secenek.hedef ?? "next";
  if (!HEDEFLER.includes(hedef)) throw new Error(`[export] bilinmeyen çıktı türü: ${hedef}`);
  const astro = hedef === "astro";
  const SHIPPED_LIB = astro ? bundle.SHIPPED_LIB_ASTRO : bundle.SHIPPED_LIB;
  const out = {};
  const dil = ciktiDili(rawSite.meta?.lang);
  const kopyala = (yol) => yorumlariCevir(yol, FILES[yol], dil, COMMENTS_EN);

  // Tarayıcı deposundan geri getirilemeyen görsel ("kiln-img:" başvurusu)
  // çıktıya kırık yol olarak gitmesin. Editör bunu daha önce kendi dilinde
  // söylüyor; buraya ancak elle yazılmış bir çağrı düşer.
  const kayip = new Set();
  JSON.stringify(rawSite, (_, v) => {
    if (typeof v === "string" && v.startsWith("kiln-img:")) kayip.add(v);
    return v;
  });
  if (kayip.size) {
    throw new Error(
      `[export] ${kayip.size} görsel tarayıcı deposundan geri getirilemedi — yeniden yükle ya da kaldır`,
    );
  }

  temaDenetle(rawSite.tokens);
  sayfalariDenetle(sayfalaraTasi(rawSite)?.pages, rawSite.meta);

  // Gömülü görseller ÖNCE dosyaya çıkarılır: bundan sonraki her adım
  // (alt denetimi, content/page.json, yerel varlık toplama) yolu görür,
  // base64'ü değil.
  const { site, assets: gomuluVarliklar } = externalizeImages(rawSite);
  /** base64 içerik — zip'e ikili olarak yazılır. */
  const assets = { ...gomuluVarliklar };

  /*
    Kendi blokları: kaynak olduğu gibi blocks/Custom/<Ad>.tsx olur.
    Editör kaydederken aynı denetimden geçiriyor; buraya hatalı bir blok
    ancak elle yazılmış bir JSON'la düşer. Derlenmeyecek proje indirilmesin.
  */
  const ozel = ozelBloklar(rawSite);
  const ozelAdlar = [...ozel.keys()].sort();
  const ozelHatalar = [];
  for (const [ad, kaynak] of ozel) {
    const { hatalar } = ozelBlokDenetle(kaynak, Object.keys(BLOCK_FILES));
    for (const h of hatalar) {
      ozelHatalar.push(`  · ${ad}: ${h.kod}${h.ayrinti ? ` (${h.ayrinti})` : ""}${h.satir ? ` satır ${h.satir}` : ""}`);
    }
  }
  if (ozelHatalar.length) {
    throw new Error(`[export] kendi bloklarında hata var:\n${ozelHatalar.join("\n")}`);
  }
  const respKullanimi = { ...RESP_USAGE };
  for (const [ad, kaynak] of ozel) respKullanimi[ad] = ozelRespKullanimi(kaynak).kullanim;

  const usedTypes = [...new Set(tumDugumler(site).map((n) => n.type))].sort();
  if (usedTypes.length === 0) {
    throw new Error("[export] sitede hiç blok yok");
  }
  // Boş sayfa yayına boş bir HTML olarak çıkardı; hangi sayfa olduğunu söyle.
  const bosSayfalar = site.pages.filter((p) => p.nodes.length === 0);
  if (bosSayfalar.length) {
    throw new Error(
      `[export] ${bosSayfalar.length} sayfada hiç blok yok: ${bosSayfalar.map((p) => sayfaYolu(p.slug)).join(", ")}`,
    );
  }
  for (const type of usedTypes) {
    if (!BLOCK_FILES[type] && !ozel.has(type)) {
      throw new Error(`[export] bilinmeyen blok tipi: ${type}`);
    }
  }

  // 0. alt metni boş görselle export edilmez (kural 7).
  //    Şema alt'ı zorunlu tutuyor ama boş dizeyi geçiriyordu; kırık
  //    erişilebilirlikle site yayına çıkmasın diye burada duruyoruz.
  const altsiz = [];
  const gorselAra = (deger, blok) => {
    if (Array.isArray(deger)) return deger.forEach((d) => gorselAra(d, blok));
    if (!deger || typeof deger !== "object") return;
    // `src` taşıyan her nesne görsel; alt anahtarı hiç olmayan görsel de
    // denetleniyor (eskiden yalnızca "alt" anahtarı olanlara bakılıyordu).
    if (typeof deger.src === "string") {
      // Adresi boş görsel = görsel YOK; Media yer tutucu basıyor, <img> çıkmıyor.
      // Boş alt orada doğru cevap — kural 7 yalnızca gerçekten basılan
      // görseller için geçerli. Aksi halde görselsiz blok export'u kilitliyor.
      if (deger.src.trim() && !String(deger.alt ?? "").trim()) {
        altsiz.push({ blok, src: deger.src });
      }
    }
    // sources: aynı görselin küçük sürümleri ({ w, src }); alt metni ana görselde.
    Object.entries(deger).forEach(([k, d]) => k !== "sources" && gorselAra(d, blok));
  };
  for (const sayfa of site.pages) {
    for (const node of sayfa.nodes) {
      gorselAra(node.props, sayfa.slug === ANA_SAYFA ? node.type : `${sayfaYolu(sayfa.slug)} · ${node.type}`);
    }
  }
  if (altsiz.length) {
    throw new Error(
      `[export] ${altsiz.length} görselin alt metni boş — düzeltmeden dışa aktarılamaz:\n` +
        altsiz.map((g) => `  · ${g.blok}: ${g.src}`).join("\n"),
    );
  }

  // 1. Sadece kullanılan bloklar — olduğu gibi kopya
  for (const type of usedTypes) {
    const path = BLOCK_FILES[type];
    if (path) out[path] = kopyala(path);
  }
  // Kendi blokları hepsi, kullanıcının yazdığı gibi (yorumlar çevrilmez).
  for (const [ad, kaynak] of ozel) out[ozelBlokDosyasi(ad)] = kaynak;

  // 2. Kayıt defteri kullanılanlarla yeniden üretilir
  out["blocks/index.ts"] = renderRegistry(usedTypes, BLOCK_FILES, dil, ozelAdlar);

  // 3. lib — olduğu gibi kopya. Liste elle tutulmuyor: bundle.mjs blokların
  //    ve şablonların import'larını izleyip çıkarıyor (scripts/shipped-files.mjs).
  if (!Array.isArray(SHIPPED_LIB) || SHIPPED_LIB.length === 0) {
    throw new Error(
      `[export] pakette ${astro ? "SHIPPED_LIB_ASTRO" : "SHIPPED_LIB"} yok — npm run dev/build bundle.mjs'i yeniden koşturur`,
    );
  }
  for (const path of SHIPPED_LIB) {
    if (!FILES[path]) throw new Error(`[export] pakette yok: ${path}`);
    out[path] = kopyala(path);
  }

  // 4. İçerik — bütün sayfalar tek dosyada; rotalar oradan okuyor.
  out["content/site.json"] = JSON.stringify(site, null, 2) + "\n";

  // 5. Token'lar + fontlar
  // tokenVars'a resolveFont VERİLMİYOR: --font-heading/--font-body'yi
  // next/font <html> üzerinde tanımlıyor, burada da basarsak çakışırlar.
  const fonts = astro ? fontPlanAstro(site.tokens) : fontPlan(site.tokens);
  out[astro ? "src/styles/tokens.css" : "app/tokens.css"] = renderTokensCss(site.tokens, fonts.cssVars, dil);

  // 6. Şablonlar
  const respClasses = collectRespClasses(site, respKullanimi);
  const sourceInline = respClasses.length
    ? `@source inline("${respClasses.join(" ")}");`
    : URETILEN[dil].noSpacing;

  // Sadece KULLANILAN blokların npm bağımlılıkları eklenir. Carousel yoksa
  // embla çıktının package.json'ına girmez — kullanılmayan bağımlılık
  // taşımak "temiz çıktı" iddiasını doğrudan çürütürdü.
  const dev = DEPS.devDependencies;
  const dependencies = astro
    ? {
        ...ASTRO_PAKETLERI,
        "@tailwindcss/vite": dev.tailwindcss,
        react: DEPS.dependencies.react,
        "react-dom": DEPS.dependencies["react-dom"],
        tailwindcss: dev.tailwindcss,
      }
    : { ...DEPS.dependencies };
  for (const type of usedTypes) {
    Object.assign(dependencies, BLOCK_DEPS[type] ?? {});
  }
  const sirala = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));
  const sortedDeps = sirala(dependencies);
  const devDependencies = astro
    ? sirala({
        "@types/node": dev["@types/node"],
        "@types/react": dev["@types/react"],
        "@types/react-dom": dev["@types/react-dom"],
        typescript: dev.typescript,
      })
    : dev;

  const renkler = site.tokens?.colors ?? {};
  // Sitenin dilinde büyük harf: Türkçede "istanbul" -> "İ", "I" değil.
  // [...]: emoji gibi iki parçalı karakter yarıdan bölünmesin.
  const ilkHarf = ([...site.meta.title.trim()][0] ?? "K").toLocaleUpperCase(dil === "tr" ? "tr" : "en");

  /**
   * README'deki blok listesi.
   *
   * Repo'yu açan kişi blocks/ altında ne olduğunu dosya adlarından tahmin
   * etmek zorunda kalmasın. Metinler lib/block-info.mjs'te — studio'nun
   * çekmecesinde gösterdiği açıklamaların aynısı, ikinci bir kopya yok.
   */
  const blokListesi = [
    ...usedTypes
      .filter((t) => BLOCK_FILES[t])
      .map((t) => `- **${t}** — ${BLOK_ACIKLAMA[t]?.[dil] ?? ""} \`blocks/${BLOCK_FILES[t].split("/")[1]}/\``),
    ...ozelAdlar.map(
      (t) => `- **${t}** — ${dil === "tr" ? "kendi bloğun" : "your own block"} \`${ozelBlokDosyasi(t)}\``,
    ),
  ].join("\n");

  const kod = ikinciDil(site.meta);
  /** README'deki sayfa listesi ve dosya ağacındaki [slug] satırı. */
  const sayfaListesi = site.pages
    .map((p) => {
      const gizli = p.noindex ? (dil === "tr" ? " (arama motorlarından gizli)" : " (hidden from search engines)") : "";
      const yazi = p.post && p.slug ? (dil === "tr" ? ` (blog yazısı, ${p.post.date})` : ` (blog post, ${p.post.date})`) : "";
      const dilEki = kod ? ` (${sayfaDili(p.slug, site.meta)})` : "";
      return `- **${p.title}** — \`${sayfaYolu(p.slug)}\`${dilEki}${yazi}${gizli}`;
    })
    .join("\n");
  /** Sitede blog yazısı varsa README'nin "Sayfalar" bölümüne bir not. */
  const yaziNotu = site.pages.some((p) => p.post && p.slug)
    ? dil === "tr"
      ? "\n\nBlog yazısı, `post: { \"date\": \"YYYY-AA-GG\" }` alanı olan sıradan bir sayfadır. Başlığı sayfanın `title`'ı, özeti `description`'ı, kapağı `PostHeader` bloğunun `cover`'ı. Blog yazıları bloğu (`BlogList`) bu yazıları en yenisi üstte listeler; yeni yazı için listeye böyle bir sayfa eklemeniz yeter."
      : "\n\nA blog post is an ordinary page with a `post: { \"date\": \"YYYY-MM-DD\" }` field. Its title is the page's `title`, its summary the `description`, its cover the `cover` of its `PostHeader` block. The blog list block (`BlogList`) lists these posts, newest first; to publish a new one, add such a page to the list."
    : "";
  /**
   * README'nin "sayfa eklemek" paragrafı. Tek sayfalık projede [slug] rotası
   * yazılmıyor (COK_SAYFA_SABLONLARI): listeye kayıt eklemek 404 verirdi.
   * O projede sayfa Kiln'de eklenip proje yeniden indiriliyor.
   */
  const sayfaEkleNotu =
    site.pages.length > 1
      ? dil === "tr"
        ? "Yeni sayfa eklemek için listeye bir kayıt daha yazın ve üst menüdeki\n`links` listesine `/adres` bağlantısını ekleyin. Menü ve alt bilgi her\nsayfada ayrı bir kayıt olarak durur; değiştirdiğinizde hepsini güncelleyin."
        : "To add a page, add another entry to the list and a `/address` link to the\nheader's `links`. The header and footer are stored once per page; when you\nchange them, update every copy."
      : dil === "tr"
        ? "Bu proje tek sayfa olarak indirildi, bu yüzden ana sayfa dışındaki\nadresler için rota dosyası yok: listeye kayıt eklerseniz o adres 404 verir.\nYeni sayfa için projenin zip'ini ya da `content/site.json` dosyasını Kiln'de\niçe aktarın, sayfayı orada ekleyin ve projeyi yeniden indirin; öteki\nsayfaların rotası o zaman projeye gelir."
        : "This project was downloaded with a single page, so it has no route for\naddresses other than the home page: an entry added to the list would give a\n404. To add a page, import the project's zip or `content/site.json` into\nKiln, add the page there and download the project again; the route for the\nother pages then comes with it.";
  /** İki dilli sitede "sayfa eklemek" paragrafının sonuna: ikinci dilin adres kuralı. */
  const ikinciDilNotu = kod
    ? dil === "tr"
      ? `\n\nİkinci dilin (${kod}) sayfalarının adresi \`"${kod}/adres"\` (ana sayfası \`"${kod}"\`). Bir sayfanın çevirisi \`translationOf\` alanında çevirdiği sayfanın adresini taşır; dil seçici ve hreflang bağlantıları bu bağdan kuruluyor. Çevirisi olmayan sayfada dil seçici öteki dilin ana sayfasına gider.`
      : `\n\nPages in the second language (${kod}) have addresses like \`"${kod}/address"\` (its home page is \`"${kod}"\`). A translated page names the page it translates in its \`translationOf\` field; the language switch and the hreflang links are built from that. On a page without a translation, the language switch goes to the other language's home page.`
    : "";
  const digerSayfalar = dil === "tr" ? "diğer sayfalar, her biri kendi adresinde" : "the other pages, each at its own address";
  const ikinciSayfalar = kod ? site.pages.filter((p) => ikinciDildeMi(p.slug, kod)) : [];
  const birincilSayisi = site.pages.length - ikinciSayfalar.length;
  const ikinciDilAdi = kod ? (dil === "tr" ? `${kod} sayfaları (ikinci dil)` : `the ${kod} pages (second language)`) : "";
  const tr = dil === "tr";
  /*
    Next'in dosya ağacı: tek dilli sitede kök düzen app/layout.tsx; iki
    dillide her dil kendi rota grubunda, ortak kabuk app/kok.tsx'te.
  */
  const nextAgaci = kod
    ? [
        `  kok.tsx        ${tr ? "JSON-LD, <html>, global stiller (iki dil için tek)" : "JSON-LD, <html>, global styles (shared by both languages)"}`,
        `  (site)/        ${tr ? `sitenin dili: layout.tsx (<html lang>), page.tsx (ana sayfa)` : `the site's language: layout.tsx (<html lang>), page.tsx (home page)`}`,
        ...(birincilSayisi > 1 ? [`  (site)/[slug]/ ${digerSayfalar}`] : []),
        `  ${`(${kod})/${kod}/`.padEnd(15)}${ikinciDilAdi}: ${tr ? `ana sayfa /${kod}, ötekiler /${kod}/adres` : `home page /${kod}, the others /${kod}/address`}`,
        `  global-not-found.tsx  ${tr ? "bulunamayan adres (404)" : "page not found (404)"}`,
      ].join("\n") + "\n"
    : [
        `  layout.tsx     ${tr ? "JSON-LD, <html lang>, global stiller" : "JSON-LD, <html lang>, global styles"}`,
        `  page.tsx       ${tr ? "ana sayfa: metadata + render" : "home page: metadata + render"}`,
        ...(site.pages.length > 1 ? [`  [slug]/page.tsx ${digerSayfalar}`] : []),
      ].join("\n") + "\n";
  const rotaSatiri = !astro
    ? nextAgaci
    : kod
      ? `${birincilSayisi > 1 ? `  pages/[slug].astro      ${digerSayfalar}\n` : ""}  pages/${kod}/          ${ikinciDilAdi}\n`
      : site.pages.length > 1
        ? `  pages/[slug].astro      ${digerSayfalar}\n`
        : "";

  /*
    Astro'da sayfa düz HTML; tarayıcıda çalışması gereken blok ("use client"
    yazan, bugün yalnızca Carousel) client:visible ile ayrıca çiziliyor.
    Astro bu yönergeyi yalnızca adıyla import edilmiş bileşende tanıyor,
    kayıt defterinden gelen değişkende değil.
  */
  const adalar = astro
    ? usedTypes.filter((t) => BLOCK_FILES[t] && /^\s*["']use client["'];?\s*$/m.test(FILES[BLOCK_FILES[t]]))
    : [];
  const adaImportlari = adalar
    .map((t) => `import { ${t} } from "@/${BLOCK_FILES[t].replace(/\.tsx$/, "")}";\n`)
    .join("");
  const adaDallari = adalar
    .map(
      (t) =>
        `    if (n.type === "${t}") return <${t} id={n.id} {...n.props} {...ekProplar(n.type)} lang={lang} client:visible />;\n`,
    )
    .join("");

  const kisaBaslik = kisaAd(site.meta.title);
  const vars = {
    name: slugify(site.meta.title),
    blockList: blokListesi,
    pageList: sayfaListesi,
    postNote: yaziNotu,
    addPageNote: sayfaEkleNotu + ikinciDilNotu,
    routeTree: rotaSatiri,
    layoutFile: kod ? "app/kok.tsx" : "app/layout.tsx",
    title: site.meta.title,
    // Üretilen TS koduna giden değerler JSON dizgesi olarak yazılır: başlıkta
    // tırnak ya da açıklamada satır sonu derlemeyi kırmasın, kötü niyetli bir
    // JSON `next build` sırasında kod çalıştıramasın.
    titleJs: JSON.stringify(site.meta.title),
    // Editörde girilen yayın adresi; yoksa yer tutucu. Ortam değişkeni
    // tanımlıysa üretilen kod onu tercih ediyor.
    siteUrl: siteAdresi(site.meta.url) ?? ORNEK_ADRES,
    siteUrlJs: JSON.stringify(siteAdresi(site.meta.url) ?? ORNEK_ADRES),
    shortTitleJs: JSON.stringify(kisaBaslik),
    descriptionJs: JSON.stringify(site.meta.description ?? ""),
    bgColorJs: JSON.stringify(renkler.bg ?? "#ffffff"),
    primaryColorJs: JSON.stringify(renkler.primary ?? "#111111"),
    fgColorJs: JSON.stringify(renkler.fg ?? "#111111"),
    mutedColorJs: JSON.stringify(renkler.muted ?? "#666666"),
    primaryFgColorJs: JSON.stringify(renkler.primaryFg ?? "#ffffff"),
    iconLetterJs: JSON.stringify(ilkHarf),
    dependencies: jsonBlock(sortedDeps, 2),
    devDependencies: jsonBlock(devDependencies, 2),
    sourceInline,
    // Sayfa şablonlarının hangi dili çizdiği. Tek dilli sitede hep sitenin dili.
    homeSlugJs: JSON.stringify(ANA_SAYFA),
    // Birincil dil varsayılan: tek dilli çıktıda kod sitenin diline bakmıyor.
    routeLang: "",
    routeLangTail: "",
    langAttr: "",
    // Tek dilli Next çıktısında kök düzen app/layout.tsx; iki dillide her
    // dilin kendi düzeni var ve ortak kabuk app/kok.tsx'te.
    rootLayout: kod
      ? ""
      : "\nexport default function RootLayout({ children }: { children: ReactNode }) {\n  return <KokDuzen>{children}</KokDuzen>;\n}\n",
    notFoundImport: kod ? 'import { KokDuzen } from "./kok";\n' : "",
    notFoundOpen: kod ? "<KokDuzen>" : "<>",
    notFoundClose: kod ? "</KokDuzen>" : "</>",
    nextConfig: kod ? "{ experimental: { globalNotFound: true } }" : "{}",
    ...(astro
      ? {
          fontProviderImport: fonts.fontProviderImport,
          fontConfig: fonts.fontConfig,
          fontComponentImport: fonts.fontComponentImport,
          fontTags: fonts.fontTags,
          islandImports: adaImportlari,
          islandBranches: adaDallari,
        }
      : { fontImport: fonts.fontImport, fontDeclarations: fonts.fontDeclarations }),
  };

  // Site ikonları — Next app/ altındaki bu adları kendisi tanıyor; Astro'da
  // public/ altında, <head>'deki bağlantılarla.
  // Next'in dokunma ikonu app/apple-icon.tsx: build'de PNG olarak çiziliyor.
  out[astro ? "public/favicon.svg" : "app/icon.svg"] = iconSvg(
    ilkHarf,
    renkler.primary ?? "#111111",
    renkler.primaryFg ?? "#ffffff",
    64,
    12,
  );
  if (astro) {
    out["public/apple-touch-icon.svg"] = iconSvg(ilkHarf, renkler.primary ?? "#111111", renkler.primaryFg ?? "#ffffff", 180, 36);
  }

  const yaz = (ortakYol, outPath, ek = {}) => {
    const tplPath = DIL_SABLONU[dil]?.[ortakYol] ?? ortakYol;
    if (!FILES[tplPath]) throw new Error(`[export] şablon yok: ${tplPath}`);
    out[outPath] = render(kopyala(tplPath), { ...vars, ...ek });
  };
  // Tek dilli sitede [slug] rotası ana sayfa dışında sayfa varsa; iki dilli
  // sitede her dil için ayrı ayrı (dilin ana sayfası dışında sayfası varsa).
  const sablonlar = astro
    ? { ...ASTRO_TEMPLATE_MAP, ...(birincilSayisi > 1 ? ASTRO_COK_SAYFA_SABLONLARI : {}) }
    : { ...TEMPLATE_MAP, ...(birincilSayisi > 1 ? COK_SAYFA_SABLONLARI : {}) };
  if (kod && !astro) {
    for (const yol of Object.keys(IKI_DILDE_TASINAN)) delete sablonlar[yol];
    for (const yol of Object.keys(COK_SAYFA_SABLONLARI)) delete sablonlar[yol];
  }
  for (const [ortakYol, outPath] of Object.entries(sablonlar)) yaz(ortakYol, outPath);

  if (kod) {
    const diller = [
      { lang: site.meta.lang, ana: ANA_SAYFA, klasor: "", sayi: birincilSayisi },
      { lang: kod, ana: kod, klasor: `${kod}/`, sayi: ikinciSayfalar.length },
    ];
    for (const d of diller) {
      const ek = d.klasor
        ? {
            homeSlugJs: JSON.stringify(d.ana),
            routeLang: JSON.stringify(d.lang),
            routeLangTail: `, ${JSON.stringify(d.lang)}`,
            langAttr: ` lang=${JSON.stringify(d.lang)}`,
          }
        : {};
      if (astro) {
        // Birincil dilin dosyaları yukarıda yazıldı; ikinci dil kendi klasöründe.
        if (!d.klasor) continue;
        yaz("template/astro/src/pages/index.astro.tpl", `src/pages/${d.klasor}index.astro`, ek);
        if (d.sayi > 1) yaz("template/astro/src/pages/[slug].astro.tpl", `src/pages/${d.klasor}[slug].astro`, ek);
        continue;
      }
      /*
        Next'te <html lang> kök düzende ve kök düzen tek değer taşıyor. Her
        dil kendi rota grubunda ("(site)", "(en)") kendi kök düzenini alıyor;
        gruplar adrese girmiyor. Bulunamayan adres iki grubun da dışında,
        app/global-not-found.tsx'te.
      */
      const grup = `app/(${d.klasor ? kod : ANA_GRUP})/${d.klasor}`;
      const kokGrup = `app/(${d.klasor ? kod : ANA_GRUP})/`;
      yaz("template/app/dil-layout.tsx.tpl", `${kokGrup}layout.tsx`, ek);
      yaz("template/app/page.tsx.tpl", `${grup}page.tsx`, ek);
      yaz("template/app/opengraph-image.tsx.tpl", `${grup}opengraph-image.tsx`, ek);
      if (d.sayi > 1) {
        yaz("template/app/[slug]/page.tsx.tpl", `${grup}[slug]/page.tsx`, ek);
        yaz("template/app/[slug]/opengraph-image.tsx.tpl", `${grup}[slug]/opengraph-image.tsx`, ek);
      }
    }
    if (!astro) {
      yaz("template/app/layout.tsx.tpl", "app/kok.tsx");
      yaz("template/app/not-found.tsx.tpl", "app/global-not-found.tsx");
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
 * @param {{ hedef?: "next" | "astro" }} [secenek]
 */
export function buildZip(site, bundle, JSZip, secenek = {}) {
  const { files, assets } = buildProjectFiles(site, bundle, secenek);
  const zip = new JSZip();

  for (const [path, content] of Object.entries(files)) {
    zip.file(path, content);
  }
  for (const [path, base64] of Object.entries(assets)) {
    zip.file(path, base64, { base64: true });
  }

  return zip;
}

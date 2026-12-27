import { BLOCK_DESCRIPTIONS } from "./block-info.mjs";
/**
 * The core that produces the zip's contents. Plain JS — so the browser
 * (lib/export.ts) and Node (scripts/verify-export.mjs) run the same code.
 * The test in CI and the zip the user downloads must come out of exactly
 * the same path.
 *
 * Does NOT go into the output repo.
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
  isForeignTypeName,
  literalExport,
} from "./custom-block-core.mjs";
import { HOME_PAGE, RESERVED_SLUGS, SLUG_PATTERN, secondLang, isInSecondLang, pageLang, pagePath, migrateToPages, truncateSlug, slugIssue, allNodes } from "./pages-core.mjs";
import {
  COLLECTION_LIMIT,
  COLLECTION_NAME_PATTERN,
  ENTRY_SLUG_PATTERN,
  ENTRY_SLUG_RESERVED,
  POSTS_KIND,
  entryPagesIssue,
  isPostPage,
  postsFolder,
  postsLast,
  splitCollections,
  splitPosts,
} from "./collections-core.mjs";
import { SCALE, nearestStep } from "./scale.mjs";
import { validColor, tokenCss } from "./tokens-core.mjs";
import { siteUrl } from "./site-url.mjs";

const TEMPLATE_MAP = {
  "template/env.example.tpl": ".env.example",
  "template/app/site-url.ts.tpl": "app/site-url.ts",
  "template/package.json.tpl": "package.json",
  "template/next.config.mjs.tpl": "next.config.mjs",
  "template/postcss.config.mjs.tpl": "postcss.config.mjs",
  "template/tsconfig.json.tpl": "tsconfig.json",
  "template/gitignore.tpl": ".gitignore",
  "template/gitattributes.tpl": ".gitattributes",
  "template/scripts/check.mjs.tpl": "scripts/check.mjs",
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
 * Templates written only when the site has pages other than the home
 * page. Carrying an empty [slug] route on a one-page site would break the
 * "no unused files" claim.
 */
const MULTI_PAGE_TEMPLATES = {
  "template/app/[slug]/page.tsx.tpl": "app/[slug]/page.tsx",
  "template/app/[slug]/opengraph-image.tsx.tpl": "app/[slug]/opengraph-image.tsx",
};

/**
 * The Astro output's templates. The same blocks, the same lib, the same
 * content/site.json; only the shell that builds the pages differs.
 * globals.css is shared by both outputs.
 */
const ASTRO_TEMPLATE_MAP = {
  "template/astro/package.json.tpl": "package.json",
  "template/astro/astro.config.mjs.tpl": "astro.config.mjs",
  "template/astro/tsconfig.json.tpl": "tsconfig.json",
  "template/astro/gitignore.tpl": ".gitignore",
  "template/gitattributes.tpl": ".gitattributes",
  "template/scripts/check.mjs.tpl": "scripts/check.mjs",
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
 * Templates that move in the bilingual Next output: the root layout goes
 * into each language's route group, the home page and its card inside the
 * group, the 404 into app/global-not-found.tsx (buildProjectFiles · code).
 */
const BILINGUAL_MOVES = {
  "template/app/layout.tsx.tpl": "app/shell.tsx",
  "template/app/page.tsx.tpl": "app/(site)/page.tsx",
  "template/app/opengraph-image.tsx.tpl": "app/(site)/opengraph-image.tsx",
  "template/app/not-found.tsx.tpl": "app/global-not-found.tsx",
};

/**
 * The route group of the pages in the site's language. Its name does not
 * depend on the language: the code stays the same in every language
 * (verify:export compares the comment-free code file by file).
 */
const MAIN_GROUP = "site";

const ASTRO_MULTI_PAGE_TEMPLATES = {
  "template/astro/src/pages/[slug].astro.tpl": "src/pages/[slug].astro",
};

/**
 * The Astro output's own packages. The studio does not install them;
 * their versions are here. `npm run verify:export -- --astro` installs and
 * builds these versions every time, so a breaking update shows up in CI.
 * Tailwind's Vite plugin is kept at the same version as tailwindcss.
 */
const ASTRO_PACKAGES = {
  astro: "^7.5.2",
  "@astrojs/react": "^7.1.10",
};

/** Output kinds. Next.js by default. */
export const TARGETS = ["next", "astro"];

/**
 * The downloaded project's language: README and comments.
 *
 * Turkish if site.meta.lang is "tr" or "tr-TR", English for every other
 * language (empty included). Most people trying Kiln don't know Turkish;
 * someone downloading a German site gets more from English than from
 * Turkish comments.
 */
export function outputLang(lang) {
  return String(lang ?? "").toLowerCase().split("-")[0] === "tr" ? "tr" : "en";
}

/** Template counterparts by language. A template not in the list is shared by both languages. */
const LANG_TEMPLATE = {
  en: {
    "template/README.md.tpl": "template/README.en.md.tpl",
    "template/astro/README.md.tpl": "template/astro/README.en.md.tpl",
  },
};

/**
 * Translates the comments into the output language. The source comments
 * are English; the Turkish ranges are computed in bundle.mjs and arrive as
 * COMMENTS_TR. Only the comment ranges change, the code stays byte for byte
 * the same (verify:export checks this).
 */
function translateComments(path, text, locale, commentsTr) {
  const changes = locale === "tr" ? commentsTr?.[path] : null;
  if (!changes) return text;
  let out = text;
  for (const [start, last, updated] of [...changes].sort((a, b) => b[0] - a[0])) {
    out = out.slice(0, start) + updated + out.slice(last);
  }
  return out;
}

/** Comments generated inside the code — because they are written here, not in a template. */
const GENERATED = {
  tr: {
    registry:
      "/**\n * Blok kayıt defteri. content/site.json'daki `type` alanı buradaki\n * anahtarla eşleşir.\n */",
    tokens: "/* content/site.json içindeki token'lardan üretildi. */",
    theme:
      "/*\n * Aynı renkleri Tailwind yardımcı sınıfı olarak da açar: bg-primary,\n * text-muted, border-border gibi. Elle blok yazarken işinize yarar.\n */",
    noSpacing: "/* Bu sayfa dinamik boşluk sınıfı kullanmıyor. */",
    collections:
      "/**\n * Sitenin koleksiyonları, girişleriyle. Her giriş kendi dosyasıdır:\n * content/collections/<ad>/<slug>.json; dosya adı slug'dır. Yeni bir\n * dosya eklemek yeni bir giriş eklemektir.\n */",
    feed: "/** Bu koleksiyonun girişleri JSON olarak; başka uygulamalar okuyabilsin diye. Derlemede bir kez yazılır. */",
    noCollections: "/** Sitenin koleksiyonu yok. Eklemek için editörde ekleyip projeyi yeniden indirin. */",
    entryPages: "/** Kendi sayfası olan girişlerin adresleri (/<koleksiyon>/<giriş>); site haritası için. */",
    posts:
      "/**\n * Blog yazıları: her yazı kendi dosyasında bir sayfadır,\n * content/collections/{{name}}/<adres>.json (ikinci dildeki bir yazı\n * content/collections/{{name}}/<dil>/ içinde); dosya adı yazının adresidir.\n * Sitenin sayfalarına katılır ve kendi adresinde derlenir. Dosya eklemek\n * yazı eklemektir.\n */",
  },
  en: {
    registry:
      "/**\n * Block registry. The `type` field in content/site.json matches a key\n * here.\n */",
    tokens: "/* Generated from the tokens in content/site.json. */",
    theme:
      "/*\n * Exposes the same colors as Tailwind utilities too: bg-primary,\n * text-muted, border-border and so on. Handy when writing blocks by hand.\n */",
    noSpacing: "/* This page uses no dynamic spacing classes. */",
    collections:
      "/**\n * The site's collections with their entries. Each entry is a file of its\n * own, content/collections/<name>/<slug>.json; the file name is the slug.\n * Adding a file adds an entry.\n */",
    feed: "/** This collection's entries as JSON, for other apps to read. Written once at build time. */",
    noCollections: "/** The site has no collections. To add one, add it in the editor and download the project again. */",
    entryPages: "/** The addresses of the entries that have pages of their own (/<collection>/<entry>); for the sitemap. */",
    posts:
      "/**\n * The blog posts: each post is a page in a file of its own,\n * content/collections/{{name}}/<address>.json (a post in the second\n * language in content/collections/{{name}}/<lang>/); the file name is the\n * post's address. They join the site's pages and are built at their own\n * address. Adding a file adds a post.\n */",
  },
};

/**
 * An export error the editor can show in the user's language: `code` picks
 * the sentence (export_<code> in lib/i18n.ts) and `items` are the lines it
 * is about. The English message stays for scripts and the console.
 */
function exportError(code, message, items = []) {
  const err = new Error(items.length ? `${message}:\n${items.join("\n")}` : message);
  err.code = code;
  err.items = items.map((line) => line.replace(/^\s*·\s*/, ""));
  return err;
}

function render(tpl, vars) {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in vars)) throw new Error(`[export] template variable missing: ${key}`);
    return vars[key];
  });
}

/** The placeholder for a site with no address entered. The build warns when it sees it. */
export const EXAMPLE_URL = "https://example.com";

// siteUrl is in a separate file: the editor uses it, but it must not
// load the whole export code on open (lib/site-url.mjs).
export { siteUrl };

/** The name of the zip and the package.json: "Kepenk Atölyesi" -> "kepenk-atolyesi". */
export function slugify(title) {
  return truncateSlug(title, 60) || "site";
}

/**
 * The short name on the home screen: the part of the title before "|", "—"
 * or a hyphen with spaces around it. A bare hyphen does not split: so
 * "Ali-Usta Kebap" does not become "Ali".
 */
export const SHORT_NAME_SEPARATOR = /\s*(?:\||[\u2014\u2013]|\s-\s)\s*/;
export function shortName(title) {
  return title.split(SHORT_NAME_SEPARATOR)[0].trim().slice(0, 24) || title;
}

/** A value off the scale goes to the nearest step — the same function as in lib/responsive.ts. */
const step = (value) => SCALE[nearestStep(value)];

/**
 * The spacing classes this site REALLY produces.
 *
 * The studio's wide safelist (~200 classes) is not copied into the output;
 * here only the counterparts of the values on the site's pages are
 * collected. A single class list is enough for all pages: globals.css is
 * shared.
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
 * The LOCAL asset paths the site refers to (like "/demo/kepenk.svg").
 *
 * Images linked by address start with https:// and need not go into the
 * zip; images uploaded in the studio are extracted separately by
 * externalizeImages. But the demo site (and hand-written JSON files) may
 * point at files under public/; if we don't carry them, the image gives a
 * 404 on the downloaded site.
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
  (site.collections ?? []).forEach((c) => (c.entries ?? []).forEach((e) => visit(e.data)));

  return [...refs].sort();
}

/**
 * blocks/index.ts. Custom blocks (customNames) are written with a default
 * export; they are registered even if unused, so the project owner can add
 * them to site.json by hand.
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
 * The font setup in the output.
 *
 * Fonts come with next/font, NOT with a CDN <link>: the files are
 * downloaded at build time and served from the repo's own domain. No third
 * party requests, no layout shift.
 *
 * ONLY the chosen fonts are produced — the studio may load all 8 fonts for
 * preview, but two go into the output.
 *
 * If a token's value is not a catalog key (a hand-written CSS stack), no
 * loader is produced for that slot and the value is written as is into
 * tokens.css.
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
 * Fonts in the Astro output: Astro's own font support (the `fonts`
 * setting). Like next/font, it downloads the files at build time and
 * serves them from the site's own domain; the browser makes no request to
 * Google.
 *
 * All the fonts in the catalog are variable fonts; the whole weight axis is
 * requested (`weights` in FONT_CATALOG).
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
  // resolveFont is NOT PASSED: next/font defines --font-heading/--font-body on
  // <html>, and if we rendered them here too they would clash.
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
 * site + bundle -> a { path: content } map.
 * Turning it into a zip is the caller's job.
 */
/** data URI mime -> file extension. */
const EXTENSIONS = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/svg+xml": "svg",
};

/** A short, stable content stamp — so the same image is not written twice. */
function contentHash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/**
 * Extracts embedded images into files.
 *
 * Images uploaded in the studio are embedded in the site JSON as data URIs
 * (the browser has no file system). There is no place for that in the
 * downloaded repo: in a project that should look hand-written, a 300 KB
 * base64 line would give it away at first sight, and Next image
 * optimisation does not work on data URIs either. So every embedded image
 * is written as a real file under public/images/, and only the path stays
 * in the JSON.
 *
 * The site OBJECT IS NOT CHANGED: the record in the studio's memory must
 * not be affected by the download; the user carries on editing where they
 * left off.
 */
export function externalizeImages(site) {
  const assets = {};
  const clone = JSON.parse(JSON.stringify(migrateToPages(site)));

  const translate = (src) => {
    const m = /^data:([^;,]+);base64,(.*)$/s.exec(src);
    if (!m) return null;
    const [, mime, b64] = m;
    const extension = EXTENSIONS[mime.toLowerCase()];
    if (!extension) throw new Error(`[export] unsupported image type: ${mime}`);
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
  // Uploaded pictures of collection entries go out to files like a block's.
  (clone.collections ?? []).forEach((c) => walk(c.entries));
  // The page's own share image goes out to a file too; otherwise base64
  // stayed in site.json.
  for (const page of clone.pages ?? []) {
    if (typeof page.ogImage === "string" && page.ogImage.startsWith("data:image/")) {
      page.ogImage = translate(page.ogImage) ?? page.ogImage;
    }
  }

  // The lock list is EDITOR state — it has no place in the downloaded content.
  delete clone.locked;
  // Custom blocks live in their own files (blocks/Custom/<Name>.tsx); if a
  // second copy of the same code sat in site.json, it would be unclear which
  // one is valid.
  delete clone.custom;

  return { site: clone, assets };
}

/**
 * The site icon — produced from the theme colour and the title's first
 * letter.
 *
 * The output had no icon at all: the browser requested /favicon.ico, got a
 * 404, and the tab showed a blank page icon. That is the first thing seen
 * in the downloaded repo.
 *
 * SVG, not PNG: the export runs both in the browser and in Node (verify),
 * and there is no PNG encoder shared by both. Next recognises the name
 * `app/icon.svg` but recognises the touch icon only as PNG/JPG; so in Next
 * the touch icon is drawn as a PNG at build time with app/apple-icon.tsx.
 * In Astro public/apple-touch-icon.svg stays: iOS may ignore an SVG touch
 * icon, and the README notes it.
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
 * A hand-written font stack: letters, digits, spaces, commas, quotes, dots,
 * hyphens. Characters like `;`, `{`, `}`, `<` could add rules to tokens.css.
 */
const FONT_STACK = /^[\p{L}\p{N} ,'"._-]+$/u;

/**
 * Theme values go into CSS (tokens.css), SVG (the site icon) and generated
 * code. The editor and the schema leave only valid colours; an invalid
 * value can only get here through a hand-written JSON. We reject it rather
 * than escape it: "white" or half a hex would look wrong when published
 * anyway.
 */
function checkTheme(tokens) {
  const issues = [];
  for (const k of COLOR_KEYS) {
    const v = tokens?.colors?.[k];
    if (!validColor(v)) issues.push(`  · color ${k}: ${JSON.stringify(v)} (must be #rgb or #rrggbb)`);
  }
  for (const slot of ["heading", "body"]) {
    const v = tokens?.font?.[slot];
    if (v === undefined || v === "" || isCatalogKey(v)) continue;
    if (typeof v !== "string" || !FONT_STACK.test(v)) {
      issues.push(`  · font ${slot}: ${JSON.stringify(v)} (must be a catalog key or a plain font stack)`);
    }
  }
  if (issues.length) throw exportError("theme", "[export] invalid theme values", issues);
}

/**
 * Collection names and entry slugs become folder, file and route names
 * (content/collections/<name>/<slug>.json, /<name>.json). The editor's
 * schema allows only safe ones; a site.json written by hand could hold
 * "../" and write outside the project.
 */
function checkCollectionNames(collections, altLang) {
  const issues = [];
  for (const c of Array.isArray(collections) ? collections : []) {
    if (typeof c?.name !== "string" || !COLLECTION_NAME_PATTERN.test(c.name)) {
      issues.push(`  · ${JSON.stringify(c?.name)}: not a collection name`);
      continue;
    }
    const pagesIssue = c.pages ? entryPagesIssue(c.name, altLang) : null;
    if (pagesIssue) issues.push(`  · ${c.name}: its entry pages would take /${c.name}/ (${pagesIssue})`);
    for (const e of Array.isArray(c.entries) ? c.entries : []) {
      if (typeof e?.slug !== "string" || !ENTRY_SLUG_PATTERN.test(e.slug)) {
        issues.push(`  · ${c.name}/${JSON.stringify(e?.slug)}: not an entry name`);
      }
    }
  }
  if (issues.length) throw exportError("slugs", "[export] collection or entry names cannot be used", issues);
}

/**
 * Page addresses become file and route names. The editor and the schema
 * leave only valid addresses; a reserved address ("index", "404") would
 * silently overwrite the home page or the "not found" page in Astro.
 */
function checkPages(pages, meta) {
  const issues = [];
  const seen = [];
  const code = secondLang(meta);
  // The second language's pages rest on that language's home page (route, menu, language switch).
  if (code && !(Array.isArray(pages) && pages.some((p) => p?.slug === code))) {
    issues.push(`  · ${JSON.stringify(code)}: the second language has no home page`);
  }
  for (const p of Array.isArray(pages) ? pages : []) {
    if (p?.slug !== HOME_PAGE) {
      const issue = slugIssue(p?.slug, seen, code);
      if (issue) issues.push(`  · ${JSON.stringify(p?.slug)}: ${issue}`);
    }
    seen.push(p?.slug);
  }
  if (issues.length) throw exportError("slugs", "[export] page addresses cannot be used", issues);
}

/**
 * The JSON Schema of this project's content/site.json: the site's shape
 * from lib/content-schema.json, with a props schema for each built-in block
 * the project has ("block-<Type>" in $defs). A custom block gets one too
 * when its `fields` can be read from its source without running it
 * (customBlockSchema); otherwise it is a known type whose props are not
 * checked. Page address rules the schema language cannot say are in
 * "x-rules" for the checker.
 *
 * @param {{ site: object, defs: Record<string, object>, blocks: Record<string, object> }} model
 * @param {string[]} builtIn the built-in block types the project has
 * @param {string[]} customNames the site's custom blocks
 * @param {string} [title]
 * @param {string[]} [setAside] block types kept in the content but not drawn (setAsideBlocks)
 * @param {Map<string, string>} [customSources] the source of each custom block that is drawn
 */
export function siteSchemaFor(model, builtIn, customNames, title, setAside = [], customSources = new Map()) {
  const site = JSON.parse(JSON.stringify(model.site));
  const nodes = site.properties?.pages?.items?.properties?.nodes;
  if (nodes) nodes.items = { $ref: "#/$defs/node" };
  const blockDefs = Object.fromEntries([
    ...builtIn.filter((t) => model.blocks[t]).map((t) => [`block-${t}`, model.blocks[t]]),
    ...[...customSources]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .flatMap(([name, source]) => {
        const schema = customBlockSchema(source);
        return schema ? [[`block-${name}`, schema]] : [];
      }),
  ]);
  const node = {
    type: "object",
    properties: { id: { type: "string" }, type: { type: "string" }, props: { type: "object" } },
    required: ["id", "type", "props"],
    allOf: Object.keys(blockDefs).map((name) => ({
      if: { properties: { type: { const: name.slice("block-".length) } }, required: ["type"] },
      then: { properties: { props: { $ref: `#/$defs/${name}` } } },
    })),
  };
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    ...(title ? { title: `${title}: content/site.json` } : {}),
    ...site,
    $defs: { ...model.defs, node, ...blockDefs },
    "x-rules": {
      slugPattern: SLUG_PATTERN.source,
      reservedSlugs: [...RESERVED_SLUGS],
      customBlocks: [...customNames].sort(),
      setAside: [...setAside].sort(),
      entryLimit: COLLECTION_LIMIT.entries,
      entryReservedSlugs: [...ENTRY_SLUG_RESERVED],
    },
  };
}

/**
 * The props schema of a custom block, from its `fields` (and the keys of
 * its `defaultProps`) read as plain literals, plus the props the editor
 * adds to every custom block. Null when `fields` is not a plain literal.
 *
 * @param {string} source
 */
export function customBlockSchema(source) {
  const fields = literalExport(source, "fields");
  if (!fields) return null;
  const properties = customFieldsSchema(fields).properties;
  for (const key of Object.keys(literalExport(source, "defaultProps") ?? {})) properties[key] ??= {};
  for (const [prop] of customRespUsage(source).usage) properties[prop] ??= { $ref: "#/$defs/spacing" };
  properties.animation ??= { $ref: "#/$defs/animation" };
  properties.appearance ??= { $ref: "#/$defs/appearance" };
  return { type: "object", properties };
}

function customFieldsSchema(fields) {
  const entries = fields && typeof fields === "object" && !Array.isArray(fields) ? Object.entries(fields) : [];
  return { type: "object", properties: Object.fromEntries(entries.map(([key, field]) => [key, customFieldSchema(field)])) };
}

/** The field types a custom block may use (custom-block-core · FIELD_TYPES). */
function customFieldSchema(field) {
  switch (field?.type) {
    case "text":
    case "textarea":
    case "link":
      return { type: "string" };
    case "number":
      return {
        type: "number",
        ...(typeof field.min === "number" ? { minimum: field.min } : {}),
        ...(typeof field.max === "number" ? { maximum: field.max } : {}),
      };
    case "select":
    case "radio":
      return Array.isArray(field.options) && field.options.every((o) => o && typeof o === "object" && "value" in o)
        ? { enum: field.options.map((o) => o.value) }
        : {};
    case "image":
      return { $ref: "#/$defs/image" };
    case "array":
      return { type: "array", items: customFieldsSchema(field.arrayFields) };
    case "object":
      return customFieldsSchema(field.objectFields);
    default:
      return {};
  }
}

/**
 * What a download carries without showing it on the site:
 *
 * unknown  block types there is no code for. Their data stays in
 *          content/site.json; the page renderer skips them.
 * custom   your own blocks that break a rule. The file is written as it is
 *          but not registered and not type-checked, so one of them cannot
 *          break the whole project.
 *
 * @param {object} rawSite
 * @param {Iterable<string>} builtInNames
 */
export function setAsideBlocks(rawSite, builtInNames) {
  const builtIn = new Set(builtInNames);
  const sources = customBlocks(rawSite);
  const custom = [...sources]
    .filter(([, sourceText]) => checkCustomBlock(sourceText, builtIn).errors.length)
    .map(([name]) => name)
    .sort();
  const types = new Set(allNodes(migrateToPages(rawSite)).map((n) => n.type));
  const unknown = [...types].filter((t) => !builtIn.has(t) && !sources.has(t)).sort();
  return { unknown, custom };
}

/**
 * The template variables that read the collections. A site without
 * collections gets none of this code: every variable is empty.
 */
function collectionTemplateVars(site, astro, text, postsName) {
  const has = Array.isArray(site.collections) && site.collections.length > 0;
  const posts = postsTemplateVars(astro, text, postsName);
  const fsImports =
    'import { existsSync, readFileSync, readdirSync } from "node:fs";\nimport { join } from "node:path";\n';
  if (!has) {
    return {
      ...posts,
      collectionsImports: postsName && !astro ? fsImports : "",
      collectionsCode: `\n${text.noCollections}\nexport function collections(): Collection[] {\n  return [];\n}\n`,
      entrySitemapImport: "",
      entrySitemap: "",
    };
  }
  // The blog's own entry in site.json is not a collection with fields.
  const own = postsName ? `\n    .filter((c) => c.kind !== ${JSON.stringify(POSTS_KIND)})` : "";
  // Entry pages: their addresses go into the sitemap.
  const withPages = site.collections.some((c) => c.pages);
  const entryPagesCode = withPages
    ? `
${text.entryPages}
export function entryPages(): string[] {
  return collections()
    .filter((c) => c.pages)
    .flatMap((c) => (c.entries ?? []).map((e) => \`/\${c.name}/\${encodeURIComponent(e.slug)}\`));
}
`
    : "";
  const entrySitemap = !withPages
    ? ""
    : astro
      ? `.concat(
      entryPages().map(
        (path) =>
          "  <url>\\n" +
          \`    <loc>\${xml(absoluteUrl(path))}</loc>\\n\` +
          "    <changefreq>monthly</changefreq>\\n" +
          "    <priority>0.6</priority>\\n" +
          "  </url>",
      ),
    )`
      : `.concat(
      entryPages().map((path) => ({
        url: \`\${SITE_URL}\${path}\`,
        changeFrequency: "monthly" as const,
        priority: 0.6,
      })),
    )`;
  const reader = astro
    ? `
const entryFiles = import.meta.glob<Record<string, unknown>>("/content/collections/*/*.json", {
  eager: true,
  import: "default",
});

${text.collections}
export function collections(): Collection[] {
  return (data.collections ?? [])${own}.map((c) => ({
    ...c,
    entries: Object.entries(entryFiles)
      .filter(([path]) => path.startsWith(\`/content/collections/\${c.name}/\`))
      .map(([path, values]) => ({ slug: path.slice(path.lastIndexOf("/") + 1, -".json".length), data: values }))
      .sort((a, b) => (a.slug < b.slug ? -1 : 1)),
  }));
}
`
    : `
${text.collections}
export function collections(): Collection[] {
  return (data.collections ?? [])${own}.map((c) => {
    const folder = join(process.cwd(), "content", "collections", c.name);
    const files = existsSync(folder) ? readdirSync(folder).filter((f) => f.endsWith(".json")).sort() : [];
    return {
      ...c,
      entries: files.map((f) => ({
        slug: f.slice(0, -".json".length),
        data: JSON.parse(readFileSync(join(folder, f), "utf8")) as Record<string, unknown>,
      })),
    };
  });
}
`;
  return {
    ...posts,
    collectionsImports: astro ? "" : fsImports,
    collectionsCode: reader + entryPagesCode,
    entrySitemapImport: withPages ? ", entryPages" : "",
    entrySitemap,
  };
}

/**
 * The code in content.ts that reads the blog's post files back in as
 * pages (lib/collections-core.mjs · splitPosts). A site without posts gets
 * the plain `data`.
 */
function postsTemplateVars(astro, text, postsName) {
  const plain = { postsCode: "", dataCode: "export const data = site as unknown as Site;" };
  if (!postsName) return plain;
  const name = JSON.stringify(postsName);
  const reader = astro
    ? `const postFiles = import.meta.glob<Omit<Page, "slug">>(
  ["/content/collections/${postsName}/*.json", "/content/collections/${postsName}/*/*.json"],
  { eager: true, import: "default" },
);

${text.posts.replaceAll("{{name}}", postsName)}
function postPages(): Page[] {
  const folder = ${JSON.stringify(`/content/collections/${postsName}/`)};
  return Object.entries(postFiles)
    .map(([path, page]) => ({ ...page, slug: path.slice(folder.length, -".json".length) }))
    .sort((a, b) => (a.slug < b.slug ? -1 : 1));
}`
    : `${text.posts.replaceAll("{{name}}", postsName)}
function postPages(): Page[] {
  const root = join(process.cwd(), "content", "collections", ${name});
  const read = (folder: string, prefix: string): Page[] =>
    readdirSync(join(root, folder), { withFileTypes: true }).flatMap((f): Page[] => {
      if (f.isDirectory() && !prefix) return read(f.name, \`\${f.name}/\`);
      if (!f.isFile() || !f.name.endsWith(".json")) return [];
      const page = JSON.parse(readFileSync(join(root, folder, f.name), "utf8")) as Omit<Page, "slug">;
      return [{ ...page, slug: prefix + f.name.slice(0, -".json".length) }];
    });
  return existsSync(root) ? read("", "").sort((a, b) => (a.slug < b.slug ? -1 : 1)) : [];
}`;
  return {
    postsCode: `${reader}\n\n`,
    dataCode: `export const data: Site = (() => {
  const content = site as unknown as Site;
  return { ...content, pages: [...content.pages, ...postPages()] };
})();`,
  };
}

/** The JSON feed of each collection: Next route handlers, Astro endpoints. */
function collectionFeeds(site, astro, text) {
  const out = {};
  for (const c of site.collections ?? []) {
    const name = JSON.stringify(c.name);
    out[astro ? `src/pages/${c.name}.json.ts` : `app/${c.name}.json/route.ts`] = astro
      ? `import { collections } from "@/src/content";\n\n${text.feed}\nexport function GET() {\n  const entries = collections().find((c) => c.name === ${name})?.entries ?? [];\n  return new Response(JSON.stringify(entries.map((e) => ({ ...e.data, slug: e.slug }))), {\n    headers: { "Content-Type": "application/json" },\n  });\n}\n`
      : `import { collections } from "@/app/content";\n\nexport const dynamic = "force-static";\n\n${text.feed}\nexport function GET() {\n  const entries = collections().find((c) => c.name === ${name})?.entries ?? [];\n  return Response.json(entries.map((e) => ({ ...e.data, slug: e.slug })));\n}\n`;
  }
  return out;
}

/**
 * @param {object} rawSite
 * @param {object} bundle generated/files.mjs
 * @param {{ target?: "next" | "astro" }} [options] output kind, Next.js by default
 * @returns {{ files: Record<string, string>, assets: Record<string, string> }}
 */
export function buildProjectFiles(rawSite, bundle, options = {}) {
  const {
    FILES,
    BLOCK_FILES,
    RESP_USAGE,
    DEPS,
    BLOCK_DEPS = {},
    PUBLIC_ASSETS = {},
    COMMENTS_TR = {},
  } = bundle;
  const target = options.target ?? "next";
  if (!TARGETS.includes(target)) throw new Error(`[export] unknown output kind: ${target}`);
  // The posts last, by address: the order the project reads them back in.
  rawSite = postsLast(rawSite);
  const astro = target === "astro";
  const SHIPPED_LIB = astro ? bundle.SHIPPED_LIB_ASTRO : bundle.SHIPPED_LIB;
  const out = {};
  const locale = outputLang(rawSite.meta?.lang);
  const copyFile = (path) => translateComments(path, FILES[path], locale, COMMENTS_TR);

  // An image that cannot be brought back from browser storage (a "kiln-img:"
  // reference) must not go into the output as a broken path. The editor says
  // so earlier, in its own language; only a hand-written call gets here.
  const missing = new Set();
  JSON.stringify(rawSite, (_, v) => {
    if (typeof v === "string" && v.startsWith("kiln-img:")) missing.add(v);
    return v;
  });
  if (missing.size) {
    throw exportError(
      "imagesMissing",
      `[export] ${missing.size} images could not be brought back from browser storage — upload them again or remove them`,
    );
  }

  checkTheme(rawSite.tokens);
  checkPages(migrateToPages(rawSite)?.pages, rawSite.meta);
  checkCollectionNames(rawSite.collections, secondLang(rawSite.meta));

  // Embedded images are extracted into files FIRST: every step after this
  // (the alt check, content/page.json, collecting local assets) sees the
  // path, not the base64.
  const { site, assets: embeddedAssets } = externalizeImages(rawSite);
  /** base64 content — written to the zip as binary. */
  const assets = { ...embeddedAssets };

  /*
    Custom blocks: the source becomes blocks/Custom/<Name>.tsx as is.
    The editor runs the same check when saving; a broken block gets here
    from a hand-written JSON or a zip edited by hand. It is set aside
    (setAsideBlocks) instead of stopping the whole download. Only a name
    that cannot be a file name stops it.
  */
  const custom = customBlocks(rawSite);
  const customNames = [...custom.keys()].sort();
  const badNames = customNames.filter((name) => !/^[A-Za-z_$][\w$]*$/.test(name));
  if (badNames.length) {
    throw exportError(
      "custom",
      "[export] custom blocks have errors",
      badNames.map((name) => `  · ${name}: nameFormat`),
    );
  }
  const aside = new Set(setAsideBlocks(rawSite, Object.keys(BLOCK_FILES)).custom);
  const registeredNames = customNames.filter((name) => !aside.has(name));
  /** A block of this type is not drawn on the downloaded site. */
  const isHidden = (type) => !Object.hasOwn(BLOCK_FILES, type) && (!custom.has(type) || aside.has(type));
  const respUsage = { ...RESP_USAGE };
  for (const [name, sourceText] of custom) respUsage[name] = customRespUsage(sourceText).usage;

  const usedTypes = [...new Set(allNodes(site).map((n) => n.type))].sort();
  if (usedTypes.length === 0) {
    throw exportError("noBlocks", "[export] the site has no blocks");
  }
  // An empty page would be published as empty HTML; say which page it is.
  const emptyPages = site.pages.filter((p) => p.nodes.length === 0);
  if (emptyPages.length) {
    throw exportError(
      "emptyPages",
      `[export] ${emptyPages.length} pages have no blocks`,
      emptyPages.map((p) => pagePath(p.slug)),
    );
  }
  for (const type of usedTypes) {
    if (!Object.hasOwn(BLOCK_FILES, type) && !custom.has(type) && !isForeignTypeName(type)) {
      throw new Error(`[export] unknown block type: ${type}`);
    }
  }

  // 0. An image with empty alt text is not exported (rule 7).
  //    The schema requires alt but let an empty string through; we stop here
  //    so the site is not published with broken accessibility.
  const missingAlt = [];
  const findImages = (value, block) => {
    if (Array.isArray(value)) return value.forEach((d) => findImages(d, block));
    if (!value || typeof value !== "object") return;
    // A hidden block inside a column: nothing of it reaches the page.
    if (typeof value.id === "string" && typeof value.type === "string" && value.props && isHidden(value.type)) return;
    // Every object carrying `src` is an image; an image with no alt key at all
    // is checked too (before, only those with an "alt" key were looked at).
    if (typeof value.src === "string") {
      // An image with an empty address = NO image; Media renders a placeholder and
      // no <img> comes out. An empty alt is the right answer there — rule 7 only
      // applies to images really rendered. Otherwise a block without an image
      // would lock up the export.
      if (value.src.trim() && !String(value.alt ?? "").trim()) {
        missingAlt.push({ block, src: value.src });
      }
    }
    // sources: smaller versions of the same image ({ w, src }); the alt text is on the main image.
    // A person's photo with no alt text is read with their name (Testimonials).
    const name = typeof value.author === "string" ? value.author.trim() : "";
    Object.entries(value).forEach(([k, d]) => {
      if (k === "sources") return;
      if (k === "photo" && name && d && typeof d === "object" && !Array.isArray(d)) {
        return findImages({ ...d, alt: d.alt || name }, block);
      }
      findImages(d, block);
    });
  };
  for (const page of site.pages) {
    for (const node of page.nodes) {
      // Not drawn, and not editable here either: its images cannot need alt text.
      if (isHidden(node.type)) continue;
      const where = page.slug === HOME_PAGE ? node.type : `${pagePath(page.slug)} · ${node.type}`;
      // A logo image with no alt text is read with the site's name as its
      // alt (lib/Logo.tsx), so it only needs its own alt when there is no name.
      const { logoImage, ...rest } = node.props ?? {};
      const named = typeof node.props?.logo === "string" && node.props.logo.trim();
      findImages(rest, where);
      if (logoImage && !named) findImages(logoImage, where);
      else if (logoImage) findImages({ ...logoImage, alt: logoImage.alt || node.props.logo }, where);
    }
  }
  for (const c of site.collections ?? []) {
    // Only image fields hold images, as npm run check reads them: a text
    // field the user named "src" is text.
    const imageKeys = (c.fields ?? []).filter((f) => f.type === "image").map((f) => f.key);
    for (const entry of c.entries ?? []) {
      for (const key of imageKeys) findImages(entry.data?.[key], `${c.name} · ${entry.slug}`);
    }
  }
  if (missingAlt.length) {
    throw exportError(
      "missingAlt",
      `[export] ${missingAlt.length} images have empty alt text — cannot export until fixed`,
      missingAlt.map((g) => `  · ${g.block}: ${g.src}`),
    );
  }

  // 1. Only the blocks used — copied as they are
  for (const type of usedTypes) {
    const path = BLOCK_FILES[type];
    if (path) out[path] = copyFile(path);
  }
  // All custom blocks, as the user wrote them (comments are not translated).
  for (const [name, sourceText] of custom) out[customBlockFile(name)] = sourceText;

  // 2. The registry is produced again with the blocks used
  out["blocks/index.ts"] = renderRegistry(usedTypes, BLOCK_FILES, locale, registeredNames);

  // 3. lib — copied as it is. The list is not kept by hand: bundle.mjs
  //    follows the imports of the blocks and templates
  //    (scripts/shipped-files.mjs).
  if (!Array.isArray(SHIPPED_LIB) || SHIPPED_LIB.length === 0) {
    throw new Error(
      `[export] the bundle has no ${astro ? "SHIPPED_LIB_ASTRO" : "SHIPPED_LIB"} — npm run dev/build runs bundle.mjs again`,
    );
  }
  for (const path of SHIPPED_LIB) {
    if (!FILES[path]) throw new Error(`[export] not in the bundle: ${path}`);
    out[path] = copyFile(path);
  }

  // 4. Content — all pages in one file; the routes read from there. Its
  //    schema sits next to it: `npm run check` validates against it.
  // Collections: each entry is a file of its own; site.json keeps the field lists.
  // Blog posts: each post is a page in a file of its own, in the blog's collection.
  const { site: entrySite, files: entryFiles } = splitCollections(site);
  const { site: contentSite, files: postFiles } = splitPosts(entrySite);
  const postsName = postsFolder(contentSite);
  out["content/site.json"] = JSON.stringify(contentSite, null, 2) + "\n";
  Object.assign(out, entryFiles, postFiles);
  if (bundle.CONTENT_SCHEMA) {
    const builtIn = usedTypes.filter((t) => BLOCK_FILES[t]);
    out["content/site.schema.json"] =
      JSON.stringify(
        siteSchemaFor(
          bundle.CONTENT_SCHEMA,
          builtIn,
          customNames,
          site.meta?.title,
          usedTypes.filter(isHidden),
          new Map([...custom].filter(([name]) => !aside.has(name))),
        ),
        null,
        2,
      ) + "\n";
  }

  // 5. Tokens + fonts
  // resolveFont is NOT PASSED to tokenVars: next/font defines
  // --font-heading/--font-body on <html>, and if we rendered them here too
  // they would clash.
  const fonts = astro ? fontPlanAstro(site.tokens) : fontPlan(site.tokens);
  out[astro ? "src/styles/tokens.css" : "app/tokens.css"] = renderTokensCss(site.tokens, fonts.cssVars, locale);

  // 6. Templates
  const respClasses = collectRespClasses(site, respUsage);
  const sourceInline = respClasses.length
    ? `@source inline("${respClasses.join(" ")}");`
    : GENERATED[locale].noSpacing;

  // Only the npm dependencies of the blocks USED are added. Without
  // Carousel, embla does not go into the output's package.json — carrying an
  // unused dependency would directly disprove the "clean output" claim.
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
  // Upper case in the site's language: in Turkish "istanbul" -> "İ", not "I".
  // [...]: so a two-part character like an emoji is not split in half.
  const initial = ([...site.meta.title.trim()][0] ?? "K").toLocaleUpperCase(locale === "tr" ? "tr" : "en");

  /**
   * The block list in the README.
   *
   * Whoever opens the repo should not have to guess what is under blocks/
   * from the file names. The texts are in lib/block-info.mjs — the same
   * descriptions the studio shows in its drawer, no second copy.
   */
  const notConnected =
    locale === "tr"
      ? " (hatalı olduğu için bağlı değil: düzeltin, `blocks/index.ts`'e ekleyin ve `tsconfig.json`'daki `exclude` listesinden çıkarın)"
      : " (not connected because it has errors: fix it, add it to `blocks/index.ts` and take it out of `exclude` in `tsconfig.json`)";
  const blockList = [
    ...usedTypes
      .filter((t) => BLOCK_FILES[t])
      .map((t) => `- **${t}** — ${BLOCK_DESCRIPTIONS[t]?.[locale] ?? ""} \`blocks/${BLOCK_FILES[t].split("/")[1]}/\``),
    ...customNames.map(
      (t) => `- **${t}** — ${locale === "tr" ? "kendi bloğun" : "your own block"} \`${customBlockFile(t)}\`${aside.has(t) ? notConnected : ""}`,
    ),
  ].join("\n");

  const code = secondLang(site.meta);
  /**
   * The page list in the README. The blog posts are not listed one by one:
   * they are files of their own (postNote), and a post added by hand must
   * not make the README differ from the next download.
   */
  const pageList = site.pages
    .filter((p) => !isPostPage(p, site.meta))
    .map((p) => {
      const hidden = p.noindex ? (locale === "tr" ? " (arama motorlarından gizli)" : " (hidden from search engines)") : "";
      const postNote = p.post && p.slug ? (locale === "tr" ? ` (blog yazısı, ${p.post.date})` : ` (blog post, ${p.post.date})`) : "";
      const langSuffix = code ? ` (${pageLang(p.slug, site.meta)})` : "";
      return `- **${p.title}** — \`${pagePath(p.slug)}\`${langSuffix}${postNote}${hidden}`;
    })
    .join("\n");
  /** A note in the README's "Pages" section if the site has blog posts: they are a collection of files. */
  const postNote = postsName
    ? locale === "tr"
      ? `\n\nBlog yazıları bir koleksiyondur: her yazı kendi dosyasında bir sayfadır,\n\`content/collections/${postsName}/<adres>.json\`. Dosya adı yazının adresidir${code ? ` (ikinci dildeki bir yazı \`content/collections/${postsName}/${code}/\` içinde)` : ""}. Yazının \`post: { "date": "YYYY-AA-GG" }\` alanı var; başlığı \`title\`, özeti \`description\`, kapağı \`PostHeader\` bloğunun \`cover\`'ı. Blog yazıları bloğu (\`BlogList\`) yazıları en yenisi üstte listeler; yeni yazı için bu klasöre bir dosya eklemeniz yeter. \`content/site.json\` blogu koleksiyonlar arasında \`"kind": "posts"\` ile anar.`
      : `\n\nBlog posts are a collection: each post is a page in a file of its own,\n\`content/collections/${postsName}/<address>.json\`. The file name is the post's address${code ? ` (a post in the second language goes in \`content/collections/${postsName}/${code}/\`)` : ""}. A post has a \`post: { "date": "YYYY-MM-DD" }\` field; its title is its \`title\`, its summary the \`description\`, its cover the \`cover\` of its \`PostHeader\` block. The blog list block (\`BlogList\`) lists the posts, newest first; to publish a new one, add a file to that folder. \`content/site.json\` lists the blog among the collections with \`"kind": "posts"\`.`
    : "";
  /**
   * The README's "adding a page" paragraph. A one-page project gets no
   * [slug] route (MULTI_PAGE_TEMPLATES): adding an entry to the list would
   * give a 404. In that project, the page is added in the editor and the
   * project is downloaded again.
   */
  const addPageNote =
    site.pages.length > 1
      ? locale === "tr"
        ? "Yeni sayfa eklemek için listeye bir kayıt daha yazın ve üst menüdeki\n`links` listesine `/adres` bağlantısını ekleyin. Menü ve alt bilgi her\nsayfada ayrı bir kayıt olarak durur; değiştirdiğinizde hepsini güncelleyin."
        : "To add a page, add another entry to the list and a `/address` link to the\nheader's `links`. The header and footer are stored once per page; when you\nchange them, update every copy."
      : locale === "tr"
        ? "Bu proje tek sayfa olarak indirildi, bu yüzden ana sayfa dışındaki\nadresler için rota dosyası yok: listeye kayıt eklerseniz o adres 404 verir.\nYeni sayfa için projenin zip'ini ya da `content/site.json` dosyasını\nsiteyi kurduğunuz editörde içe aktarın, sayfayı orada ekleyin ve projeyi\nyeniden indirin; öteki sayfaların rotası o zaman projeye gelir."
        : "This project was downloaded with a single page, so it has no route for\naddresses other than the home page: an entry added to the list would give a\n404. To add a page, import the project's zip or `content/site.json` into\nthe editor you built it with, add the page there and download the project\nagain; the route for the other pages then comes with it.";
  // The entries of a collection and the blog posts are only in the zip's
  // own files, so with either the zip is the one thing to import back.
  const pageNote = (site.collections ?? []).length || postsName
    ? addPageNote
        .replace("projenin zip'ini ya da `content/site.json` dosyasını", "projenin zip'ini")
        .replace("the project's zip or `content/site.json`", "the project's zip")
    : addPageNote;
  /** Appended to the "adding a page" paragraph: where collection entries live, and their pages. */
  const collectionList = site.collections ?? [];
  const withPages = collectionList.filter((c) => c.pages).map((c) => `\`${c.name}\``);
  const entryRoute = astro ? "src/pages/<koleksiyon>/[slug].astro" : `app/${code ? `(${MAIN_GROUP})/` : ""}<koleksiyon>/[slug]/page.tsx`;
  const collectionsNote = !collectionList.length
    ? ""
    : locale === "tr"
      ? `\n\nKoleksiyonlar (${collectionList.map((c) => `\`${c.name}\``).join(", ")}) her girişi kendi dosyasında tutar:\n\`content/collections/<koleksiyon>/<giriş>.json\`. Dosya adı girişin adıdır; dosya eklemek\ngiriş eklemektir. Her koleksiyon \`/<koleksiyon>.json\` adresinde de yayımlanır.` +
        (withPages.length
          ? `\n${withPages.join(", ")} girişlerinin \`/<koleksiyon>/<giriş>\` adresinde kendi sayfası var\n(\`${entryRoute}\`).`
          : "")
      : `\n\nCollections (${collectionList.map((c) => `\`${c.name}\``).join(", ")}) keep each entry in its own file,\n\`content/collections/<collection>/<entry>.json\`. The file name is the entry's name;\nadding a file adds an entry. Each collection is also published at \`/<collection>.json\`.` +
        (withPages.length
          ? `\nThe entries of ${withPages.join(", ")} have pages of their own at \`/<collection>/<entry>\`\n(\`${entryRoute.replace("<koleksiyon>", "<collection>")}\`).`
          : "");
  /** Appended to the "adding a page" paragraph on a bilingual site: the second language's address rule. */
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
    Next's file tree: on a one-language site the root layout is
    app/layout.tsx; on a bilingual one every language is in its own route
    group and the shared shell is in app/shell.tsx.
  */
  const nextTree = code
    ? [
        `  shell.tsx        ${tr ? "JSON-LD, <html>, global stiller (iki dil için tek)" : "JSON-LD, <html>, global styles (shared by both languages)"}`,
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
    In Astro a page is plain HTML; a block that has to run in the browser
    (one that says "use client", today only Carousel) is drawn separately
    with client:visible. Astro recognises this directive only on a
    component imported by name, not on a variable coming from the registry.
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
        `n.type === "${t}" ? <${t} id={n.id} {...n.props} {...extraProps(n.type, n.props)} lang={lang} client:visible /> : `,
    )
    .join("");

  const shortTitle = shortName(site.meta.title);
  const collectionVars = collectionTemplateVars(site, astro, GENERATED[locale], postsName);
  const vars = {
    ...collectionVars,
    name: slugify(site.meta.title),
    blockList: blockList,
    pageList: pageList,
    postNote: postNote,
    addPageNote: pageNote + secondLangNote + collectionsNote,
    routeTree: routeLine,
    layoutFile: code ? "app/shell.tsx" : "app/layout.tsx",
    title: site.meta.title,
    // Values going into generated TS code are written as JSON strings: so a
    // quote in a title or a line break in a description does not break the
    // build, and a malicious JSON cannot run code during `next build`.
    titleJs: JSON.stringify(site.meta.title),
    // The publish address entered in the editor; a placeholder if there is
    // none. If the environment variable is set, the generated code prefers it.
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
    // Which language the page templates render. On a one-language site always the site's language.
    homeSlugJs: JSON.stringify(HOME_PAGE),
    // The primary language is the default: in a one-language output the code does not look at the site's language.
    routeLang: "",
    routeLangTail: "",
    langAttr: "",
    // In a one-language Next output the root layout is app/layout.tsx; in a
    // bilingual one every language has its own layout and the shared shell is
    // in app/shell.tsx.
    rootLayout: code
      ? ""
      : "\nexport default function RootLayout({ children }: { children: ReactNode }) {\n  return <SiteShell>{children}</SiteShell>;\n}\n",
    notFoundImport: code ? 'import { SiteShell } from "./shell";\n' : "",
    notFoundOpen: code ? "<SiteShell>" : "<>",
    notFoundClose: code ? "</SiteShell>" : "</>",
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

  // Site icons — Next recognises these names under app/ itself; in Astro
  // they are under public/, with links in <head>.
  // Next's touch icon is app/apple-icon.tsx: drawn as a PNG at build time.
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
    if (!FILES[tplPath]) throw new Error(`[export] no template: ${tplPath}`);
    out[outPath] = render(copyFile(tplPath), { ...vars, ...extra });
  };
  // On a one-language site, the [slug] route if there are pages other than
  // the home page; on a bilingual site separately for each language (if the
  // language has pages other than its home page).
  const templates = astro
    ? { ...ASTRO_TEMPLATE_MAP, ...(primaryCount > 1 ? ASTRO_MULTI_PAGE_TEMPLATES : {}) }
    : { ...TEMPLATE_MAP, ...(primaryCount > 1 ? MULTI_PAGE_TEMPLATES : {}) };
  if (code && !astro) {
    for (const path of Object.keys(BILINGUAL_MOVES)) delete templates[path];
    for (const path of Object.keys(MULTI_PAGE_TEMPLATES)) delete templates[path];
  }
  for (const [sharedPath, outPath] of Object.entries(templates)) write(sharedPath, outPath);
  Object.assign(out, collectionFeeds(site, astro, GENERATED[locale]));
  // A collection whose entries have pages: one route for all its entries,
  // in the site's language (the route group of a bilingual Next site).
  for (const c of site.collections ?? []) {
    if (!c.pages) continue;
    const extra = { collectionNameJs: JSON.stringify(c.name) };
    if (astro) write("template/astro/src/pages/entry-page.astro.tpl", `src/pages/${c.name}/[slug].astro`, extra);
    else {
      const folder = `app/${code ? `(${MAIN_GROUP})/` : ""}${c.name}/`;
      write("template/app/entry-page.tsx.tpl", `${folder}[slug]/page.tsx`, extra);
      // A page at the collection's own address keeps its social card: Next
      // would send /<name>/opengraph-image to the entry route, so the card
      // gets a route of its own in that folder, drawn as the other pages' are.
      if (site.pages.some((pg) => pg.slug === c.name)) {
        out[`${folder}opengraph-image.tsx`] = [
          `import image, { generateImageMetadata as metadata } from "../[slug]/opengraph-image";`,
          ``,
          `const params = Promise.resolve({ slug: ${JSON.stringify(c.name)} });`,
          ``,
          `export const generateImageMetadata = () => metadata({ params });`,
          ``,
          `export default function OpengraphImage() {`,
          `  return image({ params });`,
          `}`,
          ``,
        ].join("\n");
      }
    }
  }
  // Set-aside blocks are not imported anywhere, but the type check reads every
  // file in the project: one bad file would stop the build.
  if (aside.size) {
    const files = [...aside].sort().map((name) => JSON.stringify(customBlockFile(name)));
    const tsconfig = out["tsconfig.json"].replace(
      /"exclude": \[([^\]]*)\]/,
      (_, list) => `"exclude": [${list}, ${files.join(", ")}]`,
    );
    if (tsconfig === out["tsconfig.json"]) throw new Error("[export] no exclude list in tsconfig.json");
    out["tsconfig.json"] = tsconfig;
  }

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
        // The primary language's files were written above; the second language is in its own folder.
        if (!d.folder) continue;
        write("template/astro/src/pages/index.astro.tpl", `src/pages/${d.folder}index.astro`, extra);
        if (d.num > 1) write("template/astro/src/pages/[slug].astro.tpl", `src/pages/${d.folder}[slug].astro`, extra);
        continue;
      }
      /*
        In Next, <html lang> is in the root layout and the root layout holds a
        single value. Every language gets its own root layout in its own route
        group ("(site)", "(en)"); groups don't go into the address. An address
        that is not found is outside both groups, in
        app/global-not-found.tsx.
      */
      const group = `app/(${d.folder ? code : MAIN_GROUP})/${d.folder}`;
      const rootGroup = `app/(${d.folder ? code : MAIN_GROUP})/`;
      write("template/app/lang-layout.tsx.tpl", `${rootGroup}layout.tsx`, extra);
      write("template/app/page.tsx.tpl", `${group}page.tsx`, extra);
      write("template/app/opengraph-image.tsx.tpl", `${group}opengraph-image.tsx`, extra);
      if (d.num > 1) {
        write("template/app/[slug]/page.tsx.tpl", `${group}[slug]/page.tsx`, extra);
        write("template/app/[slug]/opengraph-image.tsx.tpl", `${group}[slug]/opengraph-image.tsx`, extra);
      }
    }
    if (!astro) {
      write("template/app/layout.tsx.tpl", "app/shell.tsx");
      write("template/app/not-found.tsx.tpl", "app/global-not-found.tsx");
    }
  }

  // 7. Local assets referred to
  for (const ref of collectLocalAssets(site)) {
    const key = `public${ref}`;
    if (PUBLIC_ASSETS[key]) assets[key] = PUBLIC_ASSETS[key];
    // Ones not found are skipped silently: the user may be pointing at a path
    // on their own server, which is not ours to know.
  }

  return { files: out, assets };
}

/**
 * The JSZip constructor comes from outside — so this file carries no
 * dependency.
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

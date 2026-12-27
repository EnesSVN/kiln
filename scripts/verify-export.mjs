#!/usr/bin/env node
/**
 * The test that guards the project's claim.
 *
 *   produce zip -> unpack to a temp folder -> npm i -> npm run build
 *
 * If the build gives an error OR a warning, the exit code is 1. As long as
 * this test stays green, the sentence "the repo you download really works"
 * holds.
 *
 * Usage:
 *   node scripts/verify-export.mjs [site.json] [--keep] [--astro]
 *
 * --astro: produces the same site as an Astro project and builds it. If
 * Google Fonts cannot be reached in this environment,
 * KILN_VERIFY_FONTS=skip takes the font downloads out of the check (not
 * used in CI).
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";
import { isPostPage, postFile, postsFolder } from "../lib/collections-core.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const args = process.argv.slice(2);
const keep = args.includes("--keep");
const astro = args.includes("--astro");
const options = { target: astro ? "astro" : "next" };
const skipFonts = astro && process.env.KILN_VERIFY_FONTS === "skip";
const sitePath = args.find((a) => !a.startsWith("--")) ?? "data/demos/kepenk.json";

const fail = [];
const step = (msg) => console.log(`\n\x1b[1m▸ ${msg}\x1b[0m`);
const ok = (msg) => console.log(`  \x1b[32m✓\x1b[0m ${msg}`);
const bad = (msg) => {
  console.log(`  \x1b[31m✗\x1b[0m ${msg}`);
  fail.push(msg);
};

/**
 * Summary and exit. If the build fails, it ends early here: the HTML
 * checks of an unbuilt site would only produce hundreds of "not found"
 * lines.
 */
function finish() {
  if (keep) console.log(`\nTemporary folder kept: ${app}`);
  else rmSync(work, { recursive: true, force: true });
  console.log("");
  if (fail.length) {
    console.log(`\x1b[31m\x1b[1mFAILED — ${fail.length} problems\x1b[0m`);
    fail.forEach((m) => console.log(`  · ${m.split("\n")[0]}`));
    process.exit(1);
  }
  console.log("\x1b[32m\x1b[1mALL PASSED\x1b[0m");
  process.exit(0);
}

/** Reads a generated file; a check failure instead of a stack trace if it is missing. */
function readFileText(path) {
  try {
    return readFileSync(join(app, path), "utf8");
  } catch {
    bad(`could not read ${path}`);
    return null;
  }
}

/** The path of an absolute address; null if the address is not absolute or is broken. */
function urlPathname(path) {
  try {
    return new URL(path).pathname;
  } catch {
    return null;
  }
}

/**
 * On Windows npm is a .cmd file; Node does not run .cmd without a shell.
 * If we were started with `npm run`, npm's own script is called with
 * Node, otherwise a shell is opened on Windows (no spaces in the
 * arguments).
 */
function npm(args, cwd) {
  const npmScript = process.env.npm_execpath;
  if (npmScript && /\.c?js$/.test(npmScript)) return run(process.execPath, [npmScript, ...args], cwd);
  return run("npm", args, cwd, process.platform === "win32");
}

function run(cmd, cmdArgs, cwd, shell = false) {
  return execFileSync(cmd, cmdArgs, {
    cwd,
    shell,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0", CI: "1" },
    maxBuffer: 32 * 1024 * 1024,
  });
}

// ---------------------------------------------------------------------------

step("Refreshing the bundle (bundle.mjs)");
run(process.execPath, ["scripts/bundle.mjs"], ROOT);
ok("generated/ is up to date");

const { buildProjectFiles, buildZip, collectLocalAssets, externalizeImages } =
  await import("../lib/export-core.mjs");
const {
  translationPeer,
  isLangHomePage,
  langLinks,
  secondLang,
  isInSecondLang,
  pageDescription,
  pageTitle,
  pageLang,
  pageImage,
  pagePath,
  migrateToPages,
  allNodes,
} = await import("../lib/pages-core.mjs");
const bundle = await import("../generated/files.mjs");
const { customBlocks, customBlockFile } = await import("../lib/custom-block-core.mjs");
const { isCatalogKey } = await import("../lib/font-catalog.mjs");

/** The first non-empty line of the post text, with its markers (##, -, >, **, [](…)) dropped. */
function stripMarks(text) {
  const line = text.split("\n").map((x) => x.trim()).find(Boolean) ?? "";
  return line
    .replace(/^(#{2,3}|[-*]|\d+[.)]|>)\s+/, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*?/g, "");
}

// An absolute path must be accepted too: trying a site.json by hand outside CI is common.
const resolvedSite = isAbsolute(sitePath) ? sitePath : join(ROOT, sitePath);
// Old one-page (version 1) files can be tried too: they are turned into the
// format the editor reads. The export does the same itself.
const site = migrateToPages(JSON.parse(readFileSync(resolvedSite, "utf8")));
const multiPage = site.pages.length > 1;

/*
  Bilingual site: the second language's pages are at "en", "en/about".
  Each language has its own home page; the [slug] route is written if
  that language has pages other than the home page. In Next each language
  is in its own route group ("(site)", "(en)"), the shared shell in
  app/shell.tsx.
*/
const second = secondLang(site.meta);
const primaryCount = site.pages.filter((p) => !isInSecondLang(p.slug, second)).length;
const secondCount = site.pages.length - primaryCount;
const nextGroup = second ? "app/(site)/" : "app/";

/**
 * The JSON-LD escaping trap. The business name is rendered only in the
 * JSON-LD; a script closing tag is appended to it and the built HTML is
 * checked for an intact script (see the "JSON-LD" step). Without escaping,
 * a second <script> would run on the page.
 */
const LD_TRAP = "</script><script>window.__kilnLd=1</script>";
const expectsLd = Boolean(site.meta?.business?.name);
if (expectsLd) site.meta.business.name += ` ${LD_TRAP}`;
// --- Does the browser path use the same bundle as the Node path? -----------

step("browser export path");
{
  /**
   * This script imports the bundle whole; the browser uses the object
   * lib/export.ts gives. If the two part ways, CI stays green while the
   * downloaded project comes out broken — it happened once: PUBLIC_ASSETS
   * and BLOCK_DEPS were missing, the default images gave 404s, and projects
   * with Carousel did not build.
   */
  const sourceText = readFileSync(join(ROOT, "lib", "export.ts"), "utf8");
  const moduleKeys = Object.keys(bundle).filter((k) => k !== "default");
  const ns = /import\s+\*\s+as\s+(\w+)\s+from\s+["']@\/generated\/files["']/.exec(sourceText);
  const literal = /const\s+bundle\s*=\s*\{([^}]*)\}/.exec(sourceText);

  if (ns) {
    const name = ns[1];
    if (new RegExp(`buildZip\\(\\s*site\\s*,\\s*${name}\\s*,`).test(sourceText)) {
      ok(`the browser bundle is passed whole (import * as ${name}) — ${moduleKeys.length} keys`);
    } else {
      bad(`lib/export.ts uses a namespace import but does not pass ${name} to buildZip`);
    }
  } else if (literal) {
    const given = literal[1].split(",").map((t) => t.split(":")[0].trim()).filter(Boolean);
    const missing = moduleKeys.filter((k) => !given.includes(k));
    if (missing.length) {
      bad(
        "lib/export.ts builds an INCOMPLETE bundle — the zip downloaded from the browser differs from Node's. " +
          `Eksik: ${missing.join(", ")}`,
      );
    } else {
      ok("the browser bundle carries all keys");
    }
  } else {
    bad("no bundle found in lib/export.ts — the export path may have changed");
  }
}

step(`Building the zip — ${sitePath}${astro ? " (Astro)" : ""}`);
const zip = buildZip(site, bundle, JSZip, options);
const buffer = await zip.generateAsync({ type: "nodebuffer" });
ok(`zip ${(buffer.length / 1024).toFixed(1)} KB`);

const work = mkdtempSync(join(tmpdir(), "kiln-verify-"));
const app = join(work, "site");
mkdirSync(app, { recursive: true });

step("Unpacking the zip");
const loaded = await JSZip.loadAsync(buffer);
const written = [];
for (const [path, entry] of Object.entries(loaded.files)) {
  if (entry.dir) continue;
  const dest = join(app, path);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, await entry.async("nodebuffer"));
  written.push(path);
}
ok(`${written.length} files unpacked: ${work}`);

// --- Content checks ----------------------------------------------------------

step("Checking the output's content");

const pkg = JSON.parse(readFileSync(join(app, "package.json"), "utf8"));
const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
const banned = ["zod", "jszip", "@puckeditor/core", "@measured/puck", ...(astro ? ["next"] : [])];
const leaked = banned.filter((d) => d in allDeps);
if (leaked.length) bad(`leaked into the output package.json: ${leaked.join(", ")}`);
else ok(`no studio dependencies (${banned.join(", ")} searched, not found)`);
console.log(`    dependencies    : ${Object.keys(pkg.dependencies).join(", ")}`);
console.log(`    devDependencies : ${Object.keys(pkg.devDependencies).join(", ")}`);

const usedTypes = [...new Set(allNodes(site).map((n) => n.type))];

// The npm dependencies of unused blocks must NOT LEAK into the output.
// (e.g. without Carousel, embla-carousel-react must not be in package.json)
const getUsed = new Set();
for (const t of usedTypes) {
  for (const pkg of Object.keys(bundle.BLOCK_DEPS?.[t] ?? {})) getUsed.add(pkg);
}
const unused = new Set();
for (const [type, deps] of Object.entries(bundle.BLOCK_DEPS ?? {})) {
  if (usedTypes.includes(type)) continue;
  for (const pkg of Object.keys(deps)) if (!getUsed.has(pkg)) unused.add(pkg);
}
const leakedBlockDeps = [...unused].filter((pkg) => pkg in allDeps);
if (leakedBlockDeps.length) {
  bad(`an unused block dependency leaked into the output: ${leakedBlockDeps.join(", ")}`);
} else if (unused.size) {
  ok(`unused block dependencies did not leak (${[...unused].join(", ")})`);
}
for (const pkg of getUsed) {
  if (pkg in allDeps) ok(`used block dependency present: ${pkg}`);
  else bad(`used block dependency MISSING: ${pkg}`);
}
const shippedBlocks = written.filter(
  (p) => p.startsWith("blocks/") && p !== "blocks/index.ts",
);
// Custom blocks: all of them under blocks/Custom/, used or not.
const custom = customBlocks(site);
const expected = [
  ...usedTypes.filter((t) => bundle.BLOCK_FILES[t]).map((t) => bundle.BLOCK_FILES[t]),
  ...[...custom.keys()].map(customBlockFile),
].sort();
if (JSON.stringify(shippedBlocks.sort()) !== JSON.stringify(expected)) {
  bad(`block files do not match what is expected:\n      present: ${shippedBlocks}\n      expected: ${expected}`);
} else {
  ok(`only the blocks used are present (${usedTypes.join(", ")})`);
}
if (custom.size) {
  const corrupt = [...custom].filter(([name, sourceText]) => readFileSync(join(app, customBlockFile(name)), "utf8") !== sourceText);
  if (corrupt.length) bad(`custom block written differently from its source: ${corrupt.map(([name]) => name).join(", ")}`);
  else ok(`custom blocks are the same as their source: ${[...custom.keys()].join(", ")}`);
  const sj = JSON.parse(readFileSync(join(app, "content/site.json"), "utf8"));
  if ("custom" in sj) bad("content/site.json carries the custom blocks' source (it belongs in the files)");
  else ok("no copy of the source in content/site.json");
}

// The blog is a collection: every post is a file of its own, none is left in site.json.
{
  const posts = site.pages.filter((p) => isPostPage(p, site.meta));
  if (posts.length) {
    const sj = JSON.parse(readFileSync(join(app, "content/site.json"), "utf8"));
    const name = postsFolder(sj);
    const missing = posts.filter((p) => !name || !existsSync(join(app, postFile(name, p.slug))));
    const left = sj.pages.filter((p) => isPostPage(p, sj.meta));
    if (left.length) bad(`posts left in content/site.json: ${left.map((p) => p.slug).join(", ")}`);
    else if (missing.length) bad(`posts without their file: ${missing.map((p) => p.slug).join(", ")}`);
    else ok(`every post is a file of its own in content/collections/${name}/ (${posts.length})`);
  }
}

// No studio file may go into the output.
const STUDIO_ONLY = [
  /^puck\//,
  /^generated\//,
  // The project's own scripts/check.mjs comes from a template; the studio's scripts never do.
  /^scripts\/(?!check\.mjs$)/,
  /^data\//,
  /lib\/schema\.ts$/,
  /lib\/storage\.ts$/,
  /lib\/export/,
  /lib\/tokens/,
  /\.tpl$/,
];
const strays = written.filter((p) => STUDIO_ONLY.some((re) => re.test(p)));
if (strays.length) strays.forEach((f) => bad(`studio file leaked into the output: ${f}`));
else ok("no studio files leaked (puck/, schema, storage, export, templates)");

// lib/ is exactly this output kind's list: Astro has no render.tsx.
{
  const expectedLib = [...(astro ? bundle.SHIPPED_LIB_ASTRO : bundle.SHIPPED_LIB)].sort();
  const libFiles = written.filter((p) => p.startsWith("lib/")).sort();
  if (JSON.stringify(libFiles) !== JSON.stringify(expectedLib)) {
    bad(`lib/ files do not match what is expected:\n      present: ${libFiles}\n      expected: ${expectedLib}`);
  } else ok(`lib/ ${libFiles.length} files, none extra`);
}

// Did the local images the site points at go into the zip?
// If not, the site builds without errors but the images give 404s — silent
// breakage. The check is on the EXPORTED site: images uploaded in the
// studio are data URIs in the source and /images/... paths in the output.
const { site: exported } = externalizeImages(site);
const localAssets = collectLocalAssets(exported);
const missingAssets = localAssets.filter((ref) => !written.includes(`public${ref}`));
if (missingAssets.length) {
  bad(`local image not in the zip: ${missingAssets.join(", ")}`);
} else if (localAssets.length) {
  ok(`${localAssets.length} local images carried over (${localAssets.join(", ")})`);
} else {
  ok("no local image references (all external URLs)");
}

// --- Meta and identity files ---------------------------------------------------

step("meta / icon check");

if (astro) {
  const exists = (file, description) => {
    if (written.includes(file)) ok(`${file} (${description})`);
    else bad(`${file} is not in the output — ${description}`);
  };
  for (const [file, description] of [
    ["astro.config.mjs", "Astro config"],
    ["src/layouts/Layout.astro", "<head> and JSON-LD"],
    ["src/components/Blocks.astro", "the component that draws the blocks"],
    ["src/pages/index.astro", "home page"],
    ["src/pages/sitemap.xml.ts", "sitemap"],
    ["src/pages/robots.txt.ts", "robots.txt"],
    ["src/pages/manifest.webmanifest.ts", "web manifest"],
    ["src/content.ts", "typed content"],
    [".env.example", "example environment file"],
    ["public/favicon.svg", "site ikonu"],
    ["public/apple-touch-icon.svg", "apple touch ikonu"],
    ["src/pages/404.astro", "404 page in the site's language"],
  ]) {
    exists(file, description);
  }
  for (const [file, num] of [
    ["src/pages/[slug].astro", primaryCount],
    ...(second
      ? [
          [`src/pages/${second}/index.astro`, 1],
          [`src/pages/${second}/[slug].astro`, secondCount],
        ]
      : []),
  ]) {
    const needed = file.endsWith("index.astro") || num > 1;
    const present = written.includes(file);
    if (needed && !present) bad(`${num} pages but no ${file}`);
    else if (!needed && present) bad(`an unnecessary ${file} on a single page`);
    else ok(needed ? `${file} present` : `single page, no ${file}`);
  }

  const config = readFileText("astro.config.mjs") ?? "";
  if (!/SITE_URL/.test(config)) bad("astro.config.mjs does not read the publish address from SITE_URL");
  else ok("the publish address comes from SITE_URL in .env");
  const fixedFiles = ["src/pages/sitemap.xml.ts", "src/pages/robots.txt.ts", "src/content.ts"].filter((f) => {
    const content = readFileText(f);
    return content === null || /https:\/\/example\.com/.test(content);
  });
  fixedFiles.forEach((f) => bad(`${f} contains a hard-coded example.com or could not be read`));
  if (!fixedFiles.length) ok("sitemap/robots/content carry no hard-coded address");

  // Fonts: every font in the catalog is in Astro's font setting, with Turkish letters.
  const catalogFonts = ["heading", "body"].filter((slot) => isCatalogKey(site.tokens?.font?.[slot]));
  const familyCount = (config.match(/provider: fontProviders\.google\(\)/g) ?? []).length;
  const latinExt = (config.match(/subsets: \["latin", "latin-ext"\]/g) ?? []).length;
  if (familyCount !== catalogFonts.length) {
    bad(`astro.config.mjs has ${familyCount} fonts, ${catalogFonts.length} expected`);
  } else if (latinExt !== familyCount) {
    bad("a font's subsets lack latin-ext — Turkish letters (ğ ş ı İ) fall back to the fallback font");
  } else ok(`${familyCount} font, hepsi latin + latin-ext`);
} else {

  const pageTsx = readFileText(`${nextGroup}page.tsx`) ?? "";
  // On a bilingual site the shared shell is app/shell.tsx; each group's layout wraps it.
  const layoutTsx = readFileText(second ? "app/shell.tsx" : "app/layout.tsx") ?? "";
  if (!/metadataBase:\s*new URL\(/.test(layoutTsx)) {
    bad("no metadataBase in the root layout — relative og:image addresses cannot be resolved");
  } else {
    ok("metadataBase is in the root layout (all routes inherit it)");
  }
  if (!written.includes(`${nextGroup}opengraph-image.tsx`)) bad("opengraph-image.tsx is not in the output");
  else ok("the social card is produced at build time");
  if (!/themeColor/.test(layoutTsx)) bad("no viewport.themeColor in the root layout");
  else ok("theme-color is in the root layout (every page inherits it)");
  if (!/pageBySlug\(""\)/.test(pageTsx)) bad(`${nextGroup}page.tsx does not read the home page from content/site.json`);

  // The [slug] route and the page cards should be written only when a language has more than one page.
  const folders = [[nextGroup, primaryCount]];
  if (second) {
    const secondGroup = `app/(${second})/${second}/`;
    folders.push([secondGroup, secondCount]);
    for (const file of ["app/(site)/layout.tsx", `app/(${second})/layout.tsx`, `${secondGroup}page.tsx`]) {
      if (written.includes(file)) ok(`${file} (the language's root layout / home page)`);
      else bad(`${file} is not in the output`);
    }
    for (const file of ["app/layout.tsx", "app/not-found.tsx"]) {
      if (written.includes(file)) bad(`a bilingual site must not have ${file} (the root layout is in the language groups)`);
    }
    const enLayout = readFileText(`app/(${second})/layout.tsx`) ?? "";
    if (!enLayout.includes(`lang=${JSON.stringify(second)}`)) bad(`app/(${second})/layout.tsx does not set <html lang>`);
    else ok(`app/(${second})/layout.tsx <html lang="${second}">`);
  }
  for (const [folder, num] of folders) {
    for (const file of [`${folder}[slug]/page.tsx`, `${folder}[slug]/opengraph-image.tsx`]) {
      const present = written.includes(file);
      if (num > 1 && !present) bad(`${num} pages but no ${file}`);
      else if (num <= 1 && present) bad(`an unnecessary ${file} on a single page`);
      else ok(num > 1 ? `${num} pages, ${file} present` : `single page, no ${file}`);
    }
    // With dynamicParams = false, Next answers every card of a page with a
    // 404 under next start: the card's id is not among the static params.
    const card = written.includes(`${folder}[slug]/opengraph-image.tsx`) ? readFileText(`${folder}[slug]/opengraph-image.tsx`) : null;
    if (card && /^export const dynamicParams = false/m.test(card)) bad(`${folder}[slug]/opengraph-image.tsx sets dynamicParams = false; its cards are 404`);
  }

  for (const [file, description] of [
    ["app/site-url.ts", "single-source publish address"],
    [".env.example", "example environment file"],
    ["app/manifest.ts", "web manifest"],
    ["app/icon.svg", "site ikonu"],
    ["app/apple-icon.tsx", "apple touch ikonu (PNG)"],
    [second ? "app/global-not-found.tsx" : "app/not-found.tsx", "404 page in the site's language"],
  ]) {
    if (written.includes(file)) ok(`${file} (${description})`);
    else bad(`${file} is not in the output — ${description}`);
  }

  const siteUrl = readFileText("app/site-url.ts") ?? "";
  if (!/NEXT_PUBLIC_SITE_URL/.test(siteUrl)) bad("site-url.ts does not read the environment variable");
  else ok("the publish address comes from NEXT_PUBLIC_SITE_URL");
  const fixedFiles = ["app/sitemap.ts", "app/robots.ts"].filter((f) => {
    const content = readFileText(f);
    return content === null || /https:\/\/example\.com/.test(content);
  });
  fixedFiles.forEach((f) => bad(`${f} still contains a hard-coded example.com or could not be read`));
  if (!fixedFiles.length) ok("sitemap/robots carry no hard-coded address");
}

// --- Duplicate section id ------------------------------------------------------

step("section id check");
{
  // An id must be unique PER PAGE: a block in the shared menu carries the
  // same id on every page, and that is right.
  const counter = new Map();
  for (const page of site.pages) {
    for (const n of page.nodes) {
      const a = n.props?.anchorId;
      const k = `${pagePath(page.slug)}#${a}`;
      if (typeof a === "string" && a.trim()) counter.set(k, (counter.get(k) ?? 0) + 1);
    }
  }
  const duplicates = [...counter].filter(([, n]) => n > 1);
  if (duplicates.length) {
    // The browser goes to the first match; links meant for the second section
    // quietly land in the wrong place.
    duplicates.forEach(([a, n]) => bad(`the same section id on ${n} blocks: "${a}"`));
  } else {
    ok(`all ${counter.size} section ids are unique`);
  }
}

// --- Embedded images (base64) must not leak into the output ------------------

step("embedded image check");

const pageJsonPath = join(app, "content", "site.json");
const pageJson = readFileSync(pageJsonPath, "utf8");
if (/"locked"\s*:/.test(pageJson)) {
  bad("content/site.json contains editor state (locked)");
} else {
  ok("no editor state leaked into the content");
}
if (/data:image\//.test(pageJson)) {
  bad("content/site.json contains a base64 image — an embedded image was not extracted to a file");
} else {
  ok("no base64 in content/site.json");
}

/**
 * A round-trip test that actually runs the mechanism.
 *
 * The demos have no embedded images, so the check above passes on them by
 * itself. Saying "base64 does not leak" without setting up a synthetic
 * site would show an untried path as green.
 */
{
  // A 1x1 webp and a 1x1 png — the content does not matter, the format does.
  const WEBP = "UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==";
  const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const synthetic = {
    ...site,
    // A synthetic one-page site: no second language (and no home page for one).
    meta: { ...site.meta, altLang: undefined, ogImage: `data:image/png;base64,${PNG}` },
    // Only the gallery's images are counted below.
    collections: undefined,
    pages: [{ slug: "", title: "Test", nodes: [
      {
        id: "gomulu-test",
        type: "Gallery",
        props: {
          title: "Embedded image test",
          columns: 3,
          items: [
            {
              src: `data:image/webp;base64,${WEBP}`,
              alt: "embedded test image",
              // The srcset steps must come out as files too.
              sources: [
                { w: 400, src: `data:image/webp;base64,${WEBP}AA` },
                { w: 800, src: `data:image/webp;base64,${WEBP}BB` },
                { w: 1600, src: `data:image/webp;base64,${WEBP}` },
              ],
            },
            { src: `data:image/webp;base64,${WEBP}`, alt: "the same image, again" },
          ],
          animation: { type: "fade", trigger: "scroll", duration: 500, delay: 0, once: true },
        },
      },
    ] }],
  };

  try {
    const { files: sf, assets: sa } = buildProjectFiles(synthetic, bundle, options);
    const syntheticJson = sf["content/site.json"];

    if (/data:image\//.test(syntheticJson)) {
      bad("synthetic site: base64 stayed in content/site.json");
    } else {
      ok("synthetic site: base64 was removed from the JSON");
    }

    const paths = [...syntheticJson.matchAll(/"(\/images\/[^"]+)"/g)].map((m) => m[1]);
    const missing = paths.filter((y) => !sa[`public${y}`]);
    if (!paths.length) {
      bad("synthetic site: no /images/ path was produced");
    } else if (missing.length) {
      bad(`synthetic site: paths whose files were not written: ${missing.join(", ")}`);
    } else {
      ok(`${paths.length} embedded images written under public/images/`);
    }

    // If the same image is embedded twice, it must be a single file. Four files
    // in total are expected: the 1600 main source (shared by two items) + 400 +
    // 800 + meta.ogImage.
    const output = JSON.parse(syntheticJson);
    const [a, b] = output.pages[0].nodes[0].props.items.map((i) => i.src);
    const fileCount = Object.keys(sa).length;
    if (a === b && fileCount === 4) {
      ok(`the same image was reduced to a single file (${fileCount} files)`);
    } else {
      bad(`deduplication did not work: ${a} vs ${b}, ${fileCount} files`);
    }

    // srcset steps
    const sources = output.pages[0].nodes[0].props.items[0].sources ?? [];
    const corrupt = sources.filter((k) => !/^\/images\//.test(k.src));
    if (sources.length !== 3) {
      bad(`srcset steps missing: ${sources.length}/3`);
    } else if (corrupt.length) {
      bad(`srcset step not extracted to a file: ${corrupt.map((k) => k.w).join(", ")}`);
    } else {
      ok("all three srcset steps are under public/images/");
    }

    if (!/^\/images\//.test(String(JSON.parse(syntheticJson).meta.ogImage))) {
      bad("synthetic site: meta.ogImage was not exported");
    } else {
      ok("meta.ogImage was extracted to a file too");
    }
  } catch (err) {
    bad(`could not set up the synthetic site: ${err.message}`);
  }
}

// --- Output language -----------------------------------------------------------
//
// The README and comments follow the site's language: Turkish for "tr",
// English for every other language. The code must be the same in both —
// the claim "the code you download is the same code that runs in the
// studio" must hold when the comments are translated too. This step
// produces the zip in both languages in memory and compares them; the
// build is done with the site's own language above.

step("output language (README and comments)");
{
  const ts = (await import("typescript")).default;
  const { commentUnits } = await import("./comments.mjs");
  /*
    The second language cannot be the site's language. If the second
    language is "en", the English-commented output is produced with another
    language ("fr"): every language other than "tr" gets English comments,
    and the code must stay the same.
  */
  const replacement = (lang) => (lang === second ? (lang === "fr" ? "es" : "fr") : lang);
  const inLang = (lang) =>
    buildProjectFiles({ ...site, meta: { ...site.meta, lang: replacement(lang) } }, bundle, options).files;
  const tr = inLang("tr");
  const en = inLang("en");
  const de = inLang("de");

  // 1. In the English output the copied files are byte for byte the same as
  // the source. Custom blocks are the user's code: they stay in their own
  // language and are not counted here.
  const isUserCode = (f) => f.startsWith("blocks/Custom/");
  const copies = Object.keys(en).filter(
    (f) =>
      (f.startsWith("blocks/") && f !== "blocks/index.ts" && !isUserCode(f)) ||
      (f.startsWith("lib/") && bundle.FILES[f]),
  );
  const changed = copies.filter((f) => en[f] !== bundle.FILES[f]);
  if (changed.length) bad(`English output differs from the source: ${changed.join(", ")}`);
  else ok(`English output: ${copies.length} block/lib files are byte-identical to the source`);

  // 2. In the Turkish output the code without comments is the same as the
  //    English. The comparison uses TypeScript's comment-free printer, NOT
  //    our own comment finder: even if the range computation breaks, it is
  //    caught here.
  const printer = ts.createPrinter({ removeComments: true });
  const stripComments = (path, code) => {
    if (/\.css$/.test(path)) return code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").trim();
    // .astro: the leading TypeScript is printed without comments, the HTML part as is.
    if (/\.astro$/.test(path)) {
      const m = /^---\n([\s\S]*?)\n---/.exec(code);
      if (!m) return code;
      return stripComments("frontmatter.ts", m[1]) + code.slice(m.index + m[0].length);
    }
    const kind = path.endsWith(".tsx") ? ts.ScriptKind.TSX : path.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.JS;
    return printer.printFile(ts.createSourceFile(path, code, ts.ScriptTarget.Latest, false, kind));
  };
  const codeFiles = Object.keys(tr).filter((f) => /\.(tsx?|mjs|css|astro)$/.test(f) && !isUserCode(f));
  const codeDiffs = codeFiles.filter((f) => stripComments(f, tr[f]) !== stripComments(f, en[f]));
  if (codeDiffs.length) bad(`code changed outside comments in the Turkish output: ${codeDiffs.join(", ")}`);
  else ok(`Turkish output: no difference outside comments in ${codeFiles.length} code files`);

  // 3. No Turkish left in the English comments. Quoted examples (like
  //    "Menüyü aç") are excluded: they are what the comment is about.
  const isTurkish = /[ğüşıöçĞÜŞİÖÇ]/;
  const remaining = [];
  for (const f of codeFiles) {
    for (const b of commentUnits(en[f], f)) {
      if (isTurkish.test(b.text.replace(/"[^"\n]*"/g, ""))) remaining.push(`${f}: ${b.text.split("\n")[0].slice(0, 60)}`);
    }
  }
  if (remaining.length) bad(`Turkish comments left in the English output:\n    ${remaining.join("\n    ")}`);
  else ok("no Turkish comments in the English output");

  // 4. The README language, and a language not in the table ("de") falls back to English.
  if (!/^## Çalıştırma$/m.test(tr["README.md"])) bad("the Turkish README lacks the expected headings");
  else if (!/^## Running it$/m.test(en["README.md"])) bad("the English README lacks the expected headings");
  // On a bilingual site the page list writes the page's language ("(de)", "(fr)"): that difference does not count.
  else if (
    de["README.md"].replaceAll(`(${replacement("de")})`, "(?)") !== en["README.md"].replaceAll(`(${replacement("en")})`, "(?)")
  )
    bad('a site in "de" does not get the English README');
  else ok("the README follows the site's language (tr → Turkish, en and others → English)");
}

// --- Install and build ---------------------------------------------------------

step("npm install");
try {
  npm(["install", "--no-audit", "--no-fund", "--prefer-offline", "--loglevel=error"], app);
  ok("dependencies installed");
} catch (err) {
  bad(`npm install failed:\n${err.stdout ?? ""}${err.stderr ?? ""}`);
}

step("npm run check");
try {
  const checkOut = npm(["run", "--silent", "check"], app);
  // Warnings (a link to an address outside the site's pages) do not fail the
  // check: the landing page links to the studio on purpose.
  ok(`content/site.json passes its schema — ${checkOut.trim().split("\n").pop()}`);
} catch (err) {
  bad(`npm run check FAILED:\n${err.stdout ?? ""}${err.stderr ?? ""}`);
}

step("npm run build");
let buildOut = "";
try {
  buildOut = npm(["run", "build"], app);
  ok("build finished");
} catch (err) {
  buildOut = `${err.stdout ?? ""}${err.stderr ?? ""}`;
  bad("build FAILED");
  console.log(buildOut);
  finish();
}

/**
 * Notices from the environment, unrelated to the generated code.
 * The list is kept narrow ON PURPOSE — adding something here means never
 * seeing that warning again.
 */
const IGNORED_WARNINGS = [
  // Unavoidable, since we build in an empty folder every time.
  /No build cache found/i,
  // Only with KILN_VERIFY_FONTS=skip: an environment that cannot reach Google Fonts.
  ...(skipFonts ? [/No data found for font family/i] : []),
];

const warnLines = buildOut
  .split("\n")
  .filter((l) => /⚠|\bwarn(ing)?\b/i.test(l))
  .filter((l) => l.trim())
  .filter((l) => !IGNORED_WARNINGS.some((re) => re.test(l)));
if (warnLines.length) {
  bad(`the build gave warnings (${warnLines.length} lines):`);
  warnLines.forEach((l) => console.log(`      ${l.trim()}`));
} else {
  ok("no warnings");
}

// --- Is the text visible with JS off? ----------------------------------------

step("SSR HTML check (JS off scenario)");

/**
 * The HTML file produced at build time for a page. The "index" address
 * would land on the same path as the home page's file in Next; since it
 * is reserved, the export rejects it anyway
 * (lib/pages-core.mjs · RESERVED_SLUGS).
 */
const pageHtmlPath = (slug) =>
  (astro
    ? [join(app, "dist", `${slug || "index"}.html`)]
    : slug
      ? [join(app, `.next/server/app/${slug}.html`)]
      : [join(app, ".next/server/app/index.html"), join(app, ".next/server/app/page.html")]
  ).find(existsSync);
const htmlPath = pageHtmlPath("");

for (const page of site.pages) {
  const pageHtml = pageHtmlPath(page.slug);
  // On a multi-page site every message should say which page it is on.
  const locale = multiPage ? `${pagePath(page.slug)}: ` : "";
  // The page's own ok/bad come BEFORE their first use: the "not found"
  // branch below used to hit them before they were defined (TDZ), and the
  // script crashed without a summary.
  const ok = (msg) => console.log(`  \x1b[32m✓\x1b[0m ${locale}${msg}`);
  const bad = (msg) => {
    console.log(`  \x1b[31m✗\x1b[0m ${locale}${msg}`);
    fail.push(`${locale}${msg}`);
  };
  if (!pageHtml) {
    bad("no generated HTML found");
    continue;
  }
  const html = readFileSync(pageHtml, "utf8");
  const texts = [];
  /*
    Only VISIBLE text fields. Addresses (map embed, image src, tel/mailto),
    the section id, the image's alt text and the animation setting don't
    come out as text on the page; searching for them is a false alarm. The
    id alarmed once it went past 12 characters.

    It also goes inside list and object fields (items[].title,
    contact.address): only top-level fields used to be searched, so if a
    card's text disappeared the check stayed green.

    The WhatsApp button's number and preset message are not text on the
    page either; they sit in the link's address (wa.me/…?text=…).
  */
  const INVISIBLE = new Set([
    "src", "href", "anchorId", "alt", "animation", "icon", "formAction", "logoHref", "number", "prefill",
  ]);
  const collect = (value, path, node) => {
    if (Array.isArray(value)) value.forEach((d, i) => collect(d, `${path}[${i}]`, node));
    else if (value && typeof value === "object") {
      for (const [k, v] of Object.entries(value)) {
        if (!INVISIBLE.has(k) && !/url$/i.test(k)) collect(v, path ? `${path}.${k}` : k, node);
      }
    } else if (typeof value === "string" && value.length > 12 && !/^(https?:|tel:|mailto:|#|\/)/.test(value)) {
      // Post text is written with markers ("## Heading", "**bold**"); it comes
      // out on the page without them. The first line without markers is searched.
      texts.push([path, node.type === "Article" && path === "body" ? stripMarks(value) : value]);
    }
  };
  for (const node of page.nodes) collect(node.props, "", node);
  // Text with tags removed: a split heading is broken into <span>s, so it
  // does not appear unbroken in the raw HTML, but the browser and crawlers
  // read the text joined. The right question is not "is it unbroken" but
  // "is it readable".
  const plainText = html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");

  let missing = 0;
  for (const [key, value] of texts) {
    // A multi-line field (like pricing features) turns into separate items line
    // by line; the first non-empty line is searched.
    // In multi-line fields (pricing items, comparison values) the first line
    // with a letter or digit is searched: lines like "-" and "✓" are drawn as
    // icons on the page and do not appear as text.
    const firstLine =
      value
        .split("\n")
        .map((x) => x.trim())
        .find((x) => /[\p{L}\p{N}]/u.test(x)) ?? "";
    const probe = firstLine.slice(0, 40).split("&")[0].split("<")[0];
    if (probe && !plainText.includes(probe)) {
      bad(`not in the SSR text (${key}): "${probe}"`);
      missing++;
    }
  }
  if (!missing) ok(`${texts.length} text fields readable in the SSR text`);

  // Search and sharing: title, description, canonical address, share image
  // and noindex. The expected values come from the rules the studio uses
  // (lib/pages-core.mjs); it fails if pageMetadata in the template drifts.
  {
    const resolvePath = (v) =>
      v
        .replace(/&quot;/g, '"')
        .replace(/&#x27;|&#39;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&");
    const meta = (name) => {
      const m = new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`).exec(html);
      return m ? resolvePath(m[1]) : null;
    };
    const title = /<title>([^<]*)<\/title>/.exec(html);
    const expectedTitle = pageTitle(site, page);
    if (!title || resolvePath(title[1]) !== expectedTitle) {
      bad(`<title> is not as expected: "${title ? resolvePath(title[1]) : "none"}" (expected "${expectedTitle}")`);
    } else ok(`<title> "${expectedTitle}"`);
    if (meta("description") !== pageDescription(site, page)) {
      bad(`description is not as expected: "${meta("description")}"`);
    } else ok("description correct");
    const canonical = /<link rel="canonical" href="([^"]*)"/.exec(html);
    if (!canonical || urlPathname(canonical[1]) !== pagePath(page.slug)) {
      bad(`wrong canonical address: ${canonical ? canonical[1] : "none"}`);
    } else ok(`kanonik adres ${pagePath(page.slug)}`);
    const image = meta("og:image");
    const custom = pageImage(site, page);
    const card = page.slug ? `/${page.slug}/opengraph-image` : "/opengraph-image";
    if (astro) {
      // The Astro output draws no card: no image, no tag.
      if (!custom && image) bad(`og:image on a page without an image: ${image}`);
      else if (custom && (!image || !image.endsWith(custom.replace(/^https?:\/\/[^/]+/, "")))) {
        bad(`og:image is not the page's image: ${image ?? "none"}`);
      } else ok(custom ? "og:image is the page's image" : "no share image, and no og:image");
    } else if (!image) bad("no og:image — no image shows when shared");
    else if (custom && !image.endsWith(custom.replace(/^https?:\/\/[^/]+/, ""))) {
      bad(`og:image is not the page's image: ${image}`);
    } else if (!custom && !urlPathname(image)?.startsWith(card)) {
      bad(`og:image is not the page's card: ${image}`);
    } else ok(`og:image ${custom ? "is the page's image" : "is the card drawn at build time"}`);
    // Next and Astro must render the same share tags.
    const ogUrl = meta("og:url");
    if (!ogUrl || !canonical || ogUrl !== canonical[1]) bad(`og:url is not the same as the canonical address: ${ogUrl ?? "none"}`);
    else ok("og:url is the same as the canonical address");
    if (meta("og:site_name") !== site.meta.title) bad(`og:site_name is not the site's name: ${meta("og:site_name") ?? "none"}`);
    else ok("og:site_name is the site's name");
    if (image) {
      const altText = meta("og:image:alt");
      // The drawn card's description is the page's name (the site's name on a
      // language's home page); for the page's own image, the page's full title.
      const expectedAlt = custom
        ? pageTitle(site, page)
        : isLangHomePage(page.slug, site.meta)
          ? site.meta.title
          : page.title;
      if (!altText) bad("og:image present but no og:image:alt");
      else if (altText !== expectedAlt) bad(`og:image:alt is not as expected: "${altText}" (expected "${expectedAlt}")`);
      else ok("og:image:alt sayfaya ait");
    }
    const robots = meta("robots") ?? "";
    if (page.noindex && !/noindex/.test(robots)) bad("marked noindex but has no robots meta");
    else if (!page.noindex && /noindex/.test(robots)) bad("the page is hidden from search engines");
    else if (page.noindex) ok("hidden from search engines (noindex)");
  }

  // JSON-LD: "</script>" in the business name must not close the script early.
  if (expectsLd) {
    // Post pages have a second JSON-LD (BlogPosting); the business info is the
    // LocalBusiness one.
    const all = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    const ld = all.find((m) => m[1].includes("LocalBusiness")) ?? null;
    let name = null;
    try {
      name = ld ? JSON.parse(ld[1]).name : null;
    } catch {
      name = null;
    }
    if (!ld) bad("no JSON-LD script in the HTML");
    else if (html.includes(LD_TRAP)) bad("JSON-LD not escaped: the </script> in the business name landed raw in the HTML");
    else if (!name || !name.endsWith(LD_TRAP)) bad(`JSON-LD could not be parsed or the name is broken: ${String(name).slice(0, 80)}`);
    else ok("JSON-LD escaped: a business name containing </script> does not close the script");
  }

  // Do the fonts come through next/font or a CDN?
  const cdn = /fonts\.googleapis\.com|fonts\.gstatic\.com|@import\s+url\(/i;
  if (cdn.test(html)) bad("fonts are fetched from a CDN — next/font should be used");
  else ok("no font CDN link");

  // The file name has more than one dot: <hash>.p.<hash>.woff2
  const selfHosted =
    html.match(astro ? /\/_astro\/fonts\/[\w.-]+\.woff2?/g : /\/_next\/static\/media\/[\w.-]+\.woff2?/g) ?? [];
  const hasCatalog = ["heading", "body"].some((slot) => isCatalogKey(site.tokens?.font?.[slot]));
  if (selfHosted.length) ok(`${selfHosted.length} font files served from the site's own domain`);
  else if (skipFonts) {
    if (page === site.pages[0]) console.log("  · font files not checked (KILN_VERIFY_FONTS=skip)");
  }
  // A font outside the catalog (system) has no file to download; the same in Next.
  else if (!hasCatalog) ok("no catalog font, a system font is used");
  else bad("no self-hosted font file found");

  // Are the no-JS protection layers in place?
  if (/classList\.add\("js"\)/.test(html)) ok("the js class is added by an inline script");
  else bad("no inline script adds the js class — text may stay hidden with JS off");

  // The heading text must appear ONCE in the HTML.
  // A split heading used to produce an sr-only copy plus the visible pieces,
  // and h1.textContent gave the heading twice (search engines read it
  // twice).
  for (const node of page.nodes) {
    const title = node.props?.title;
    const anim = node.props?.animation;
    if (typeof title !== "string" || !title.trim()) continue;
    if (!anim || anim.splitBy === "none" || !anim.splitBy) continue;

    // In a split heading plain text is not searched; the repetition count of the words is checked.
    const firstWord = title.trim().split(/\s+/)[0];
    const occurrences = html.split(`>${firstWord}<`).length - 1;
    if (occurrences > 1) {
      bad(`the split heading appears ${occurrences} times in the HTML (duplicate text): "${firstWord}"`);
    } else {
      ok(`the split heading appears once ("${firstWord}")`);
    }
  }

  // Images can sit inside arrays/objects too (Gallery items[],
  // Features items[].image). The earlier check looked only at the first
  // level of the props, so on those demos rule 7 passed silently without
  // being checked.
  const images = [];
  const walk = (value) => {
    if (Array.isArray(value)) return value.forEach(walk);
    if (!value || typeof value !== "object") return;
    // An image with an empty address renders no <img> (Media draws a
    // placeholder); the alt check only makes sense for those really rendered.
    if (typeof value.src === "string" && value.src.trim() && "alt" in value) {
      images.push(value);
    }
    // Same as the export: a person's photo with no alt is read with their name.
    const name = typeof value.author === "string" ? value.author.trim() : "";
    Object.entries(value).forEach(([k, d]) =>
      walk(k === "photo" && name && d && typeof d === "object" ? { ...d, alt: d.alt || name } : d),
    );
  };
  page.nodes.forEach((n) => {
    // And a logo image with no alt is read with the logo text.
    const { logoImage, ...rest } = n.props ?? {};
    walk(rest);
    const logoName = typeof n.props?.logo === "string" ? n.props.logo.trim() : "";
    if (logoImage) walk(logoName ? { ...logoImage, alt: logoImage.alt || logoName } : logoImage);
  });

  const emptyAlt = images.filter((img) => !img.alt || !String(img.alt).trim());
  if (emptyAlt.length) {
    bad(`${emptyAlt.length} images have empty alt text: ${emptyAlt.map((i) => i.src).join(", ")}`);
  }
  // React escapes attribute values when rendering (Alsancak'ta -> Alsancak&#x27;ta).
  // A raw comparison took a correctly rendered alt text for "missing".
  const attrEsc = (s) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#x27;");
  const missingAlts = images.filter(
    (img) => img.alt && !html.includes(`alt="${attrEsc(String(img.alt))}"`),
  );
  for (const img of missingAlts) bad(`alt text not in the HTML: ${img.alt}`);

  // Empty field = the element is not rendered at all. An empty <h1> left a
  // nameless heading for screen readers and an invisible gap on the page.
  const emptyElements = [...html.matchAll(/<(h1|h2|h3|p|blockquote|figcaption)\b[^>]*>\s*<\/\1>/g)];
  if (emptyElements.length) {
    bad(`${emptyElements.length} empty text elements: ${emptyElements.map((m) => m[1]).join(", ")}`);
  } else ok("no empty text elements");
  const emptyLinks = [...html.matchAll(/<a\b[^>]*>\s*<\/a>/g)];
  if (emptyLinks.length) bad(`${emptyLinks.length} empty links (no accessible name)`);

  if (!images.length) ok("no images on the page");
  else if (!emptyAlt.length && !missingAlts.length) {
    ok(`alt text in place for ${images.length} images`);
  }
}

// ---------------------------------------------------------------------------

// --- Sitemap -------------------------------------------------------------------
//
// Every listable page once; noindex pages never.

if (custom.size) {
  step("custom blocks");
  /*
    Not whether the custom block compiled, but whether it was DRAWN: a block
    missing from the registry quietly returns null (lib/render.tsx), and the
    build stays green. The block's plain-text props are searched in the
    page's HTML.
  */
  for (const page of site.pages) {
    const nodes = page.nodes.filter((n) => custom.has(n.type));
    if (!nodes.length) continue;
    const path = pageHtmlPath(page.slug);
    const html = path ? readFileSync(path, "utf8") : "";
    for (const n of nodes) {
      const textValues = Object.values(n.props ?? {}).filter(
        (v) => typeof v === "string" && v.length > 3 && !/[&<>"'/#]/.test(v),
      );
      const missing = textValues.filter((m) => !html.includes(m));
      if (!textValues.length) ok(`${pagePath(page.slug)}: ${n.type} (no text props, skipped)`);
      else if (missing.length) bad(`${pagePath(page.slug)}: ${n.type} not drawn on the page: ${missing.join(" · ")}`);
      else ok(`${pagePath(page.slug)}: ${n.type} drawn (${textValues.length} texts)`);
    }
  }
}

/** The entries that have pages of their own (a collection with pages: true), with their built HTML. */
const entryPages = (site.collections ?? [])
  .filter((c) => c.pages)
  .flatMap((c) =>
    (c.entries ?? []).map((e) => ({
      collection: c,
      entry: e,
      path: `/${c.name}/${encodeURIComponent(e.slug)}`,
      file: astro ? join(app, "dist", c.name, `${e.slug}.html`) : join(app, ".next/server/app", c.name, `${e.slug}.html`),
    })),
  );
const entryPagePaths = entryPages.map((x) => x.path);

if (entryPagePaths.length) {
  step("entry pages");
  for (const { collection: c, entry: e, path, file } of entryPages) {
    const titleKey = c.fields.find((f) => f.type === "text")?.key;
    const raw = titleKey ? e.data?.[titleKey] : undefined;
    const title = typeof raw === "string" ? raw.trim() : undefined;
    if (!existsSync(file)) bad(`${path} was not built`);
    else if (title && !/[&<>"']/.test(title) && !readFileSync(file, "utf8").includes(title)) {
      bad(`${path} does not show its title "${title}"`);
    } else ok(`${path} built`);
  }
}

step("sitemap");
{
  const path = join(app, astro ? "dist/sitemap.xml" : ".next/server/app/sitemap.xml.body");
  if (!existsSync(path)) bad("sitemap.xml was not produced");
  else {
    const xml = readFileSync(path, "utf8");
    const paths = [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
    const expected = [...site.pages.filter((p) => !p.noindex).map((p) => pagePath(p.slug)), ...entryPagePaths];
    const missing = expected.filter((y) => !paths.includes(y));
    const extra = paths.filter((y) => !expected.includes(y));
    if (missing.length) bad(`pages missing from the sitemap: ${missing.join(", ")}`);
    if (extra.length) bad(`addresses that should not be in the sitemap: ${extra.join(", ")}`);
    if (!missing.length && !extra.length) {
      const hidden = site.pages.length - (expected.length - entryPagePaths.length);
      const entries = entryPagePaths.length ? ` and ${entryPagePaths.length} entry pages` : "";
      ok(`the sitemap has ${expected.length - entryPagePaths.length} pages${entries}${hidden ? `, ${hidden} hidden pages left out` : ""}`);
    }
  }
  const robotsPath = join(app, astro ? "dist/robots.txt" : ".next/server/app/robots.txt.body");
  if (!existsSync(robotsPath) || !/Sitemap: .*\/sitemap\.xml/.test(readFileSync(robotsPath, "utf8"))) {
    bad("robots.txt does not point to the sitemap");
  } else ok("robots.txt points to the sitemap");
}

// --- Blog -------------------------------------------------------------------
//
// The post list must show every post (the first N if there is a limit),
// newest first and linked to its own address; a post page must render its
// date in <time> and its title in <h1>, be shared as an "article" and carry
// BlogPosting JSON-LD. The expected list is rebuilt here with the studio's
// rule.

const allPosts = site.pages
  .filter((p) => p.slug && p.post)
  .sort((a, b) => (a.post.date < b.post.date ? 1 : a.post.date > b.post.date ? -1 : 0));
const listPages = site.pages.filter((p) => p.nodes.some((n) => n.type === "BlogList"));

if (allPosts.length || listPages.length) {
  step("blog");
  const resolvePath = (v) =>
    v
      .replace(/&quot;/g, '"')
      .replace(/&#x27;|&#39;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");

  for (const page of listPages) {
    const path = pageHtmlPath(page.slug);
    if (!path) continue;
    const html = resolvePath(readFileSync(path, "utf8"));
    // On a bilingual site the list shows only the posts in the page's language.
    const locale = pageLang(page.slug, site.meta);
    const posts = allPosts.filter((y) => pageLang(y.slug, site.meta) === locale);
    for (const list of page.nodes.filter((n) => n.type === "BlogList")) {
      const limit = Number(list.props.limit) > 0 ? Number(list.props.limit) : posts.length;
      const expected = posts.slice(0, limit);
      const escape = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const find = (y) => html.search(new RegExp(`<a href="/${y.slug}"[^>]*>${escape(y.title)}</a>`));
      const positions = expected.map(find);
      const missing = expected.filter((_, i) => positions[i] < 0).map((y) => y.slug);
      const extra = posts.slice(limit).filter((y) => find(y) >= 0);
      const inOrder = positions.every((k, i) => i === 0 || k > positions[i - 1]);
      const locale = `${pagePath(page.slug)} (${list.id})`;
      if (missing.length) bad(`${locale}: posts missing from the list: ${missing.join(", ")}`);
      else if (extra.length) bad(`${locale}: posts past the limit are in the list: ${extra.map((y) => y.slug).join(", ")}`);
      else if (!inOrder) bad(`${locale}: posts are not sorted newest first`);
      else ok(`${locale}: ${expected.length} posts in the list, newest first`);
    }
  }

  for (const post of allPosts) {
    const path = pageHtmlPath(post.slug);
    const locale = pagePath(post.slug);
    if (!path) {
      bad(`${locale}: no HTML for the post`);
      continue;
    }
    const html = readFileSync(path, "utf8");
    const plain = resolvePath(html);
    if (post.nodes.some((n) => n.type === "PostHeader")) {
      if (!plain.includes(`<time dateTime="${post.post.date}"`) && !plain.includes(`<time datetime="${post.post.date}"`)) {
        bad(`${locale}: the publish date is not rendered with <time>`);
      } else ok(`${locale}: tarih <time datetime="${post.post.date}">`);
      const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(plain);
      if (!h1 || h1[1].replace(/<[^>]+>/g, "") !== post.title) bad(`${locale}: <h1> is not the post's title`);
      else ok(`${locale}: <h1> is the post's title`);
    }
    if (!/<meta property="og:type" content="article"/.test(html)) bad(`${locale}: og:type is not "article"`);
    else ok(`${locale}: shared as an article, with the publish date`);
    const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map((m) => {
        try {
          return JSON.parse(m[1]);
        } catch {
          return null;
        }
      })
      .find((j) => j?.["@type"] === "BlogPosting");
    if (!ld) bad(`${locale}: no BlogPosting JSON-LD`);
    else if (ld.headline !== post.title || ld.datePublished !== post.post.date) {
      bad(`${locale}: wrong BlogPosting title or date`);
    } else ok(`${locale}: BlogPosting JSON-LD`);
  }
}

// --- Links between pages -------------------------------------------------------
//
// "/surec#sss" must go to a section with that id on that page; if not, the
// check fails. It is read from the built HTML, so the links the blocks
// really render are checked.
//
// A path not on the site ("/blog") is only noted, it does not fail: another
// app on the same domain may serve that path. Kiln's own landing page goes
// to the studio's "/edit" and "/preview/…" paths too.

step("links between pages");
{
  const paths = new Map(site.pages.map((p) => [pagePath(p.slug), p]));
  const broken = new Set();
  const outside = new Set();
  let num = 0;
  // The entry pages' links are checked too (their menu and footer, a link field).
  const sources = [
    ...site.pages.map((page) => ({ label: pagePath(page.slug), file: pageHtmlPath(page.slug) })),
    ...entryPages.map((x) => ({ label: x.path, file: existsSync(x.file) ? x.file : undefined })),
  ];
  for (const { label, file } of sources) {
    if (!file) continue;
    const html = readFileSync(file, "utf8");
    for (const m of html.matchAll(/<a\b[^>]*\shref="(\/[^"]*)"/g)) {
      const href = m[1].replace(/&amp;/g, "&");
      // Not files (/images/x.webp, /demo/y.pdf) and Next's own paths.
      if (href.startsWith("//") || href.startsWith("/_next/") || href.startsWith("/_astro/")) continue;
      if (/\.[a-z0-9]{2,5}$/i.test(href.split(/[?#]/)[0])) continue;
      const [path, anchor] = href.split("#");
      const pathPart = path.split("?")[0];
      const target = paths.get(pathPart.replace(/\/$/, "") || "/");
      // An entry's own page (checked in "entry pages").
      if (!target && entryPagePaths.includes(pathPart.replace(/\/$/, ""))) {
        num += 1;
        continue;
      }
      if (!target) {
        outside.add(pathPart);
        continue;
      }
      num += 1;
      if (anchor) {
        const targetHtml = readFileSync(pageHtmlPath(target.slug), "utf8");
        if (!targetHtml.includes(` id="${anchor}"`)) {
          broken.add(`${label} → ${href} (no #${anchor} on that page)`);
        }
      }
    }
  }
  if (broken.size) [...broken].forEach((k) => bad(`broken internal link: ${k}`));
  else ok(num ? `${num} internal links checked, all sections in place` : "no links between pages");
  if (outside.size) {
    console.log(`  · paths with no page on the site (another app must serve them): ${[...outside].join(", ")}`);
  }
}

// --- Hard-coded string check ---------------------------------------------------
//
// The texts that go to screen readers in the blocks were hard-coded in
// Turkish: when you downloaded an English site, the menu button said
// "Menüyü aç". Now they all come from lib/block-text.ts, by site language.
//
// The check does not look for Turkish LETTERS. I tried that and it missed:
// "slayta git" has no Turkish character. The rule is structural —
// attributes that carry text cannot take a plain string; it must be bt()
// or a prop.

step("fixed string check");
{
  const TEXT_ATTRIBUTES = ["aria-label", "aria-roledescription", "aria-description", "title", "placeholder"];
  const sources = written.filter(
    (f) => (f.startsWith("blocks/") || f.startsWith("lib/")) && /\.tsx?$/.test(f),
  );
  const read = (f) => readFileSync(join(app, f), "utf8");

  const stripComments = (code) =>
    code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

  /**
   * Extracts the attribute expression BY MATCHING CURLY BRACES.
   *
   * It was first tried with a regex and missed: in
   * aria-label={`${i + 1}. slayta git`} the closing of ${...} cut the
   * expression early, a single quote was left, and the string was not
   * counted. Exactly the line it should have caught.
   */
  const extractExpr = (code, opening) => {
    let depth = 0;
    let quote = null;
    for (let j = opening; j < code.length; j += 1) {
      const c = code[j];
      if (quote) {
        if (c === "\\") j += 1;
        else if (c === quote) quote = null;
        continue;
      }
      if (c === '"' || c === "'" || c === "`") quote = c;
      else if (c === "{") depth += 1;
      else if (c === "}") {
        depth -= 1;
        if (depth === 0) return code.slice(opening + 1, j);
      }
    }
    return null;
  };

  // The strings in bt(...) calls are dictionary keys — those are legitimate.
  // bt(...) calls and ${...} interpolations are legitimate: the first comes
  // from the dictionary, the second is code (`${items.length}` is a variable
  // name, not a string).
  const withoutBt = (expr) =>
    expr.replace(/bt\([\s\S]*?\)/g, "").replace(/\$\{[^}]*\}/g, "");
  const hasString = (expr) => /(["'`])(?:[^"'`\\]|\\.)*[A-Za-z]{2}(?:[^"'`\\]|\\.)*\1/.test(expr);

  const constants = [];
  for (const f of sources) {
    const code = stripComments(read(f));
    for (const attr of TEXT_ATTRIBUTES) {
      for (const m of code.matchAll(new RegExp(`${attr}=(["{])`, "g"))) {
        if (m[1] === '"') {
          const last = code.indexOf('"', m.index + attr.length + 2);
          constants.push(`${f}: ${attr}="${code.slice(m.index + attr.length + 2, last)}"`);
          continue;
        }
        const expr = extractExpr(code, m.index + attr.length + 1);
        if (expr !== null && hasString(withoutBt(expr))) {
          constants.push(`${f}: ${attr}={${expr.trim().slice(0, 60)}}`);
        }
      }
    }
  }
  if (constants.length) {
    bad(`${constants.length} hard-coded text attributes (do not follow the site's language):\n    ` + constants.join("\n    "));
  } else {
    ok(`no hard-coded text attributes in ${sources.length} source files`);
  }

  // Is the rendered HTML really in the site's language? Even if the source is
  // clean, if lang is not passed the dictionary falls back to the default and
  // nobody notices.
  const btSource = written.includes("lib/block-text.ts") ? read("lib/block-text.ts") : null;
  if (!btSource) {
    bad("lib/block-text.ts is not in the output");
  } else if (htmlPath) {
    const html = readFileSync(htmlPath, "utf8");
    const langs = {};
    for (const m of btSource.matchAll(/^  (\w+): \{$([\s\S]*?)^  \},$/gm)) {
      langs[m[1]] = [...m[2].matchAll(/: "([^"]+)"/g)].map((x) => x[1]);
    }
    const siteLang = (site.meta.lang ?? "en").toLowerCase().split("-")[0];
    const expected = langs[siteLang] ?? langs.en;
    const foreign = Object.entries(langs)
      .filter(([d]) => d !== siteLang && langs[d])
      .flatMap(([d, strings]) =>
        strings
          // Strings with placeholders do not appear raw in the HTML.
          .filter((t) => !t.includes("{") && !expected.includes(t))
          .filter((t) => html.includes(`"${t}"`) || html.includes(`>${t}<`))
          .map((t) => `${d}: "${t}"`),
      );
    if (foreign.length) {
      bad(`dictionary strings OTHER than the site language (${siteLang}) in the HTML: ${foreign.join(", ")}`);
    } else {
      ok(`dictionary strings follow the site language (${siteLang})`);
    }
  }
}

// ---------------------------------------------------------------------------

// --- Two languages -------------------------------------------------------------
//
// Every page states its own language in <html lang>; a page with a
// translation shows its address in both languages with hreflang
// (x-default in the site's language), a page without one has no
// hreflang. The language switch's links go to the same place as the
// studio's rule (langLinks).

if (second) {
  step("two languages");
  for (const page of site.pages) {
    const path = pageHtmlPath(page.slug);
    const route = pagePath(page.slug);
    if (!path) {
      bad(`${route}: no HTML found`);
      continue;
    }
    const html = readFileSync(path, "utf8");
    const locale = pageLang(page.slug, site.meta);
    const lang = /<html[^>]*\slang="([^"]*)"/.exec(html)?.[1];
    if (lang !== locale) bad(`${route}: <html lang="${lang ?? ""}"> (beklenen "${locale}")`);
    else ok(`${locale}: <html lang="${locale}">`);

    const alternates = [...html.matchAll(/<link rel="alternate" href[Ll]ang="([^"]*)" href="([^"]*)"/g)].map(
      (m) => `${m[1]} ${urlPathname(m[2])}`,
    );
    // The translation's address; the home page's is "" (empty but present), otherwise null.
    const es = translationPeer(site.pages, page.slug, site.meta);
    const expected =
      es !== null
        ? [page.slug, es]
            .map((s) => `${pageLang(s, site.meta)} ${pagePath(s)}`)
            .concat(`x-default ${pagePath(isInSecondLang(page.slug, second) ? es : page.slug)}`)
            .sort()
        : [];
    if (alternates.sort().join(" | ") !== expected.join(" | ")) {
      bad(`${locale}: hreflang is not as expected: ${alternates.join(", ") || "none"} (expected ${expected.join(", ") || "none"})`);
    } else ok(`${locale}: ${es !== null ? `hreflang ${expected.length} addresses` : "no translation, no hreflang"}`);

    if (page.nodes.some((n) => n.type === "LanguageSwitch")) {
      // The language switch's links are <a> elements carrying hreflang (not <link>s).
      const tags = [...html.matchAll(/<a [^>]*href[Ll]ang="[^"]*"[^>]*>/g)].map((m) => m[0]);
      const attribute = (label, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(label)?.[1];
      const links = tags.map((e) => `${attribute(e, "lang")} ${attribute(e, "href")}`);
      const requested = langLinks(site.pages, page.slug, site.meta).map((d) => `${d.lang} ${d.href}`);
      const open = tags.find((e) => /aria-current="page"/.test(e));
      const activeLang = open ? attribute(open, "lang") : undefined;
      if (links.join(" | ") !== requested.join(" | ")) {
        bad(`${locale}: language switch links ${links.join(", ") || "none"} (expected ${requested.join(", ")})`);
      } else if (activeLang !== locale) bad(`${locale}: the active language in the switch is "${activeLang ?? ""}" (expected "${locale}")`);
      else ok(`${locale}: language switch ${requested.join(", ")}`);
    }
  }

  // The sitemap states the page's version in the other language too.
  const sitemapPath = join(app, astro ? "dist/sitemap.xml" : ".next/server/app/sitemap.xml.body");
  const map = existsSync(sitemapPath) ? readFileSync(sitemapPath, "utf8") : "";
  const paired = site.pages.filter((p) => !p.noindex && translationPeer(site.pages, p.slug, site.meta) !== null);
  const line = (map.match(/<xhtml:link[^>]*hreflang="/g) ?? []).length;
  if (paired.length && !line) bad("no hreflang in the sitemap");
  else ok(`${line} hreflang lines in the sitemap (${paired.length} translated pages)`);
}

// --- Animation CSS safety nets -------------------------------------------------

step("Checking the animation CSS");
const cssFiles = [];
const cssDir = join(app, astro ? "dist/_astro" : ".next/static/chunks");
if (existsSync(cssDir)) {
  for (const f of readdirSync(cssDir)) {
    if (f.endsWith(".css")) cssFiles.push(readFileSync(join(cssDir, f), "utf8"));
  }
}
const allCss = cssFiles.join("\n");

if (!allCss) {
  bad("no generated CSS found");
} else {
  // prefers-reduced-motion: a user who turned motion off must not see animation
  const rm = allCss.match(/@media[^{]*prefers-reduced-motion[^{]*\{([\s\S]{0,400})/);
  if (!rm) {
    bad("no prefers-reduced-motion block in the CSS");
  } else if (!/opacity:\s*1/.test(rm[1]) || !/transition:\s*none/.test(rm[1])) {
    bad(`the prefers-reduced-motion block does not neutralise animation: ${rm[1].slice(0, 120)}`);
  } else {
    ok("prefers-reduced-motion turns animation off");
  }

  // There may be several scripting: none blocks (the before-after slider is
  // hidden with JavaScript off); one that shows the content is enough.
  const sc = [...allCss.matchAll(/@media[^{]*scripting:\s*none[^{]*\{([\s\S]{0,400})/g)];
  if (!sc.length) bad("no scripting: none block in the CSS");
  else if (!sc.some((m) => /opacity:\s*1/.test(m[1]))) bad("the scripting: none block does not show the content");
  else ok("scripting: none keeps the content visible");

  if (/\.js\s+\[data-anim\]/.test(allCss)) ok("hiding depends on the .js class");
  else bad("hiding does not depend on the .js class");
}

// Did an extra client component come in because of animation?
step("Client component count");
// The directive must be a line on its own — "use client" appearing inside
// a comment does not make a client component.
const CLIENT_DIRECTIVE = /^\s*["']use client["'];?\s*$/m;
const clientFiles = written.filter((f) => {
  if (!/\.(tsx|ts)$/.test(f)) return false;
  return CLIENT_DIRECTIVE.test(readFileSync(join(app, f), "utf8"));
});
// Allowed client components: lib/Reveal + Carousel (if used).
// There must be NO client component under lib/ other than Reveal —
// SplitText, styles, anim and responsive must stay on the server.
// Reveal is now a server component; the observer is in the inline script
// in <head>. In the output the only client component is Carousel (and
// only if used).
const allowed = new Set(["blocks/Carousel/Carousel.tsx"]);
const unexpected = clientFiles.filter((f) => !allowed.has(f));
const libClient = clientFiles.filter((f) => f.startsWith("lib/"));

if (unexpected.length) {
  bad(`unexpected client component: ${unexpected.join(", ")}`);
} else if (libClient.length) {
  bad(`extra client component under lib/: ${libClient.join(", ")}`);
} else {
  ok(
    clientFiles.length
      ? `client components: ${clientFiles.join(", ")}`
      : "NO client components — animation is entirely server + inline script",
  );
}

if (astro) {
  /*
    In Astro a block that runs in the browser is an "island": drawn with
    client:visible, it sits in the HTML as <astro-island>. There must be as
    many islands as Carousels, no more (if every block were an island, the
    page would carry all of React).
  */
  step("Astro islands");
  const islandTypes = new Set(clientFiles.flatMap((f) => Object.entries(bundle.BLOCK_FILES).filter(([, y]) => y === f).map(([t]) => t)));
  for (const page of site.pages) {
    const path = pageHtmlPath(page.slug);
    if (!path) continue;
    const html = readFileSync(path, "utf8");
    const islands = [...html.matchAll(/<astro-island\b[^>]*component-url="([^"]+)"/g)].map((m) => m[1]);
    const expected = page.nodes.filter((n) => islandTypes.has(n.type)).length;
    const locale = pagePath(page.slug);
    if (islands.length !== expected) bad(`${locale}: ${islands.length} islands, ${expected} expected`);
    else if (islands.some((u) => !existsSync(join(app, "dist", u)))) bad(`${locale}: no JavaScript file for the island`);
    else if (expected) ok(`${locale}: ${expected} islands (client:visible), files in place`);
  }
  // If process.env stays in the browser bundle, the page throws "process is not defined".
  const jsDir = join(app, "dist/_astro");
  const withProcess = readdirSync(jsDir).filter(
    (f) => f.endsWith(".js") && /process\.env/.test(readFileSync(join(jsDir, f), "utf8")),
  );
  if (withProcess.length) bad(`process.env left in the browser bundle: ${withProcess.join(", ")}`);
  else ok("no process.env in the browser bundle");
}

finish();

#!/usr/bin/env node
/**
 * Reads the blocks/ + lib/ + template/ files and embeds them under generated/.
 *
 * Every line that goes into the output repo passes through here. Files are
 * copied AS THEY ARE — not a single line of code is transformed. The claim
 * "the code you download is the same code that runs in the studio" rests on
 * this.
 *
 * The one exception is comments: if the site is Turkish, the comments are
 * swapped for their Turkish translations from the scripts/comments.tr.txt
 * table. Only the ranges are computed here (COMMENTS_TR); the export does
 * the swapping; the code stays the same.
 *
 * Runs as predev/prebuild.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { shippedLib } from "./shipped-files.mjs";
import { translateFile, readTable } from "./comments.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT_DIR = join(ROOT, "generated");

/** Packages already present in every output — they do not count as block dependencies. */
const BASE_DEPS = ["react", "react-dom", "next"];

const read = (rel) => readFileSync(join(ROOT, rel), "utf8");
const posix = (p) => p.split(sep).join("/");

function walk(dir, acc = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

/** Strip comments — so regex scans don't catch text inside comments. */
function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

/**
 * Extracts which prop of a block is used for which Tailwind prefix:
 *   resp(padding, "p")  ->  ["padding", "p"]
 *
 * With this map, the export works out the classes the site REALLY produces
 * and narrows the @source inline line.
 *
 * If it sees a resp( call it cannot parse, it BLOWS UP. If it skipped it
 * silently, that block would come out without spacing in the output and
 * nobody would notice.
 */
function extractRespUsage(src, label) {
  const clean = stripComments(src);
  const usage = [];

  const strict = /resp\(\s*([A-Za-z_$][\w$]*)\s*,\s*"([a-z][a-z-]*)"\s*\)/g;
  const found = new Set();
  let m;
  while ((m = strict.exec(clean)) !== null) {
    found.add(m.index);
    usage.push([m[1], m[2]]);
  }

  // Is there an unmatched resp( call left?
  const any = /\bresp\s*\(/g;
  while ((m = any.exec(clean)) !== null) {
    if (!found.has(m.index)) {
      const snippet = clean.slice(m.index, m.index + 80).split("\n")[0];
      throw new Error(
        `[bundle] ${label}: a resp() call that cannot be parsed.\n` +
          `  Expected form: resp(propName, "prefix")\n` +
          `  Bulunan: ${snippet}\n` +
          `  Calls that don't match this form produce no spacing classes in the output.`,
      );
    }
  }

  return usage;
}

/** Block name -> file path, from the blocks/index.ts registry. */
function readRegistry() {
  const src = read("blocks/index.ts");
  const map = {};
  // Several names on one line (`import { A, B } from "./x"`) and single
  // quotes are accepted too; type imports (`type X`) are not blocks.
  const re = /import\s*\{([^}]*)\}\s*from\s*(["'])\.\/([^"']+)\2/g;
  let m;
  while ((m = re.exec(stripComments(src))) !== null) {
    for (const name of m[1].split(",").map((x) => x.trim()).filter(Boolean)) {
      if (name.startsWith("type ")) continue;
      map[name.split(/\s+as\s+/).pop()] = `blocks/${m[3]}.tsx`;
    }
  }
  if (Object.keys(map).length === 0) {
    throw new Error("[bundle] no block imports found in blocks/index.ts");
  }
  return map;
}

/** Read the real installed versions — so the output is pinned to the versions we tested. */
function installedVersion(pkg) {
  const p = JSON.parse(read(`node_modules/${pkg}/package.json`));
  return `^${p.version}`;
}

function main() {
  const files = {};

  // 1. Blocks (except index.ts — the export produces it again with the ones used)
  const blockFiles = walk(join(ROOT, "blocks"))
    .map((f) => posix(relative(ROOT, f)))
    .filter((f) => f !== "blocks/index.ts");
  for (const f of blockFiles) files[f] = read(f);

  // 2. lib — the list comes from the imports (scripts/shipped-files.mjs). When
  //    a block imports a new shared file, it goes into the bundle by itself;
  //    it used to need writing into two separate lists by hand, and when one
  //    was forgotten the unpacked repo did not build.
  const SHIPPED_LIB = shippedLib(ROOT);
  // The Astro output's list: no render.tsx; the templates have their own imports.
  const SHIPPED_LIB_ASTRO = shippedLib(ROOT, "astro");
  for (const f of [...SHIPPED_LIB, ...SHIPPED_LIB_ASTRO]) files[f] = read(f);

  // 3. template
  for (const f of walk(join(ROOT, "template")).map((f) => posix(relative(ROOT, f)))) {
    files[f] = read(f);
  }

  // 4. Block registry + resp usage
  const registry = readRegistry();
  const respUsage = {};
  for (const [name, path] of Object.entries(registry)) {
    if (!files[path]) {
      throw new Error(`[bundle] no file for ${name}: ${path}`);
    }
    respUsage[name] = extractRespUsage(files[path], path);
  }

  // 5. The blocks' npm dependencies — per block, automatic.
  //
  // We keep no list by hand: the "bare" imports in the block source (not
  // relative, not starting with @/) are scanned and matched with their
  // installed versions. So when a block starts using a new package it shows
  // up here by itself and goes into the output ONLY when that block is used.
  // Example imports in comments are not counted; single quotes accepted.
  const bareRe = /from\s+(["'])([^"'.][^"']*)\1/g;
  const blockDeps = {};
  for (const [name, path] of Object.entries(registry)) {
    const found = {};
    let m;
    const code = stripComments(files[path]);
    while ((m = bareRe.exec(code)) !== null) {
      const spec = m[2];
      if (spec.startsWith("@/") || spec.startsWith("node:")) continue;
      // Reduce sub-paths like "embla-carousel-react/x" to the package name
      const pkg = spec.startsWith("@")
        ? spec.split("/").slice(0, 2).join("/")
        : spec.split("/")[0];
      if (BASE_DEPS.includes(pkg)) continue;
      found[pkg] = installedVersion(pkg);
    }
    if (Object.keys(found).length) blockDeps[name] = found;
  }


  // 6. Output dependencies — zod/puck/jszip DO NOT GO HERE
  const deps = {
    dependencies: {
      next: installedVersion("next"),
      react: installedVersion("react"),
      "react-dom": installedVersion("react-dom"),
    },
    devDependencies: {
      "@tailwindcss/postcss": installedVersion("@tailwindcss/postcss"),
      "@types/node": installedVersion("@types/node"),
      "@types/react": installedVersion("@types/react"),
      "@types/react-dom": installedVersion("@types/react-dom"),
      tailwindcss: installedVersion("tailwindcss"),
      typescript: installedVersion("typescript"),
    },
  };

  // 7. public/ assets — base64, because they may be png/jpg too.
  // The export puts ONLY the ones the site refers to into the zip.
  const assets = {};
  const publicDir = join(ROOT, "public");
  if (existsSync(publicDir)) {
    for (const full of walk(publicDir)) {
      const rel = posix(relative(ROOT, full));
      // public/thumbs are the studio's drawer thumbnails — not part of the site.
      // If they went into the bundle, they would be candidates for every export
      // and their base64 would load ~200 KB into /edit for nothing.
      if (rel.startsWith("public/thumbs/")) continue;
      assets[rel] = readFileSync(full).toString("base64");
    }
  }

  // 8. The Turkish translations of comments — only for shipped files.
  // A comment with a missing translation does not stop the build (it stays
  // English); npm run i18n:check catches it, with the file name.
  const table = readTable();
  const commentsTr = {};
  let missingComments = 0;
  const toTranslate = [
    ...blockFiles,
    ...new Set([...SHIPPED_LIB, ...SHIPPED_LIB_ASTRO]),
    ...Object.keys(files).filter((f) => f.startsWith("template/")),
  ];
  for (const f of toTranslate) {
    const { changes, missing } = translateFile(files[f], f, table);
    if (changes.length) commentsTr[f] = changes;
    missingComments += missing.length;
  }
  if (missingComments) {
    console.warn(
      `[bundle] ${missingComments} comments have no Turkish translation; they stay English in Turkish downloads. ` +
        "Details: npm run i18n:check",
    );
  }

  mkdirSync(OUT_DIR, { recursive: true });

  const banner =
    "// Generated by scripts/bundle.mjs — DO NOT EDIT BY HAND.\n" +
    `// Kaynak: blocks/, ${SHIPPED_LIB.join(", ")}, template/\n`;

  const mjs =
    banner +
    `export const FILES = ${JSON.stringify(files, null, 2)};\n\n` +
    `export const BLOCK_FILES = ${JSON.stringify(registry, null, 2)};\n\n` +
    `export const RESP_USAGE = ${JSON.stringify(respUsage, null, 2)};\n\n` +
    `export const DEPS = ${JSON.stringify(deps, null, 2)};\n\n` +
    `export const BLOCK_DEPS = ${JSON.stringify(blockDeps, null, 2)};\n\n` +
    `export const SHIPPED_LIB = ${JSON.stringify(SHIPPED_LIB, null, 2)};\n\n` +
    `export const SHIPPED_LIB_ASTRO = ${JSON.stringify(SHIPPED_LIB_ASTRO, null, 2)};\n\n` +
    `export const PUBLIC_ASSETS = ${JSON.stringify(assets, null, 2)};\n\n` +
    `export const COMMENTS_TR = ${JSON.stringify(commentsTr)};\n\n` +
    `export const CONTENT_SCHEMA = ${readFileSync(join(ROOT, "lib", "content-schema.json"), "utf8").trim()};\n`;
  writeFileSync(join(OUT_DIR, "files.mjs"), mjs);

  // The typed face the app imports. The data lives in one place (files.mjs);
  // the verify script on the Node side reads the same file.
  const ts =
    banner +
    `export { FILES, BLOCK_FILES, RESP_USAGE, DEPS, BLOCK_DEPS, SHIPPED_LIB, SHIPPED_LIB_ASTRO, PUBLIC_ASSETS, COMMENTS_TR, CONTENT_SCHEMA } from "./files.mjs";\n`;
  writeFileSync(join(OUT_DIR, "files.ts"), ts);

  // The editor compiles the custom blocks' Tailwind classes in the browser
  // (lib/custom-block.ts). The theme file cannot be imported as CSS (Next
  // would count it as a page style); it is written here as text.
  const theme = readFileSync(join(ROOT, "node_modules", "tailwindcss", "theme.css"), "utf8");
  writeFileSync(
    join(OUT_DIR, "tailwind-theme.mjs"),
    "// Generated by scripts/bundle.mjs — DO NOT EDIT BY HAND.\n" +
      `export const TAILWIND_THEME = ${JSON.stringify(theme)};\n`,
  );
  writeFileSync(
    join(OUT_DIR, "tailwind-theme.d.mts"),
    "export declare const TAILWIND_THEME: string;\n",
  );

  // Blocks that have a drawer thumbnail. So the editor does not request a
  // missing image (a 404 on every open); it draws a placeholder of the same
  // size instead.
  const thumbsDir = join(ROOT, "public", "thumbs");
  const thumbnails = existsSync(thumbsDir)
    ? readdirSync(thumbsDir)
        .filter((name) => name.endsWith(".webp"))
        .map((name) => name.slice(0, -".webp".length))
        .sort()
    : [];
  writeFileSync(
    join(OUT_DIR, "thumbnails.mjs"),
    "// Generated by scripts/bundle.mjs — DO NOT EDIT BY HAND.\n" +
      `export const THUMBNAILS = ${JSON.stringify(thumbnails)};\n`,
  );
  writeFileSync(
    join(OUT_DIR, "thumbnails.d.mts"),
    "export declare const THUMBNAILS: string[];\n",
  );

  const bytes = Object.values(files).reduce((n, c) => n + c.length, 0);
  console.log(
    `[bundle] ${Object.keys(files).length} files, ${(bytes / 1024).toFixed(1)} KB · ` +
      `${Object.keys(assets).length} public assets · ` +
      `block dependencies: ${Object.keys(blockDeps).length ? JSON.stringify(blockDeps) : "none"} · ` +
      `bloklar: ${Object.keys(registry).join(", ")}`,
  );
}

main();

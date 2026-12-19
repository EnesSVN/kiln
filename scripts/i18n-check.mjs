#!/usr/bin/env node
/**
 * Translation check.
 *
 * Every `label:` value in puck/*.config.ts must have an entry in the
 * lib/i18n.ts · LABELS table. A label without one shows up in Turkish in
 * the English interface — it breaks here so it does not go unnoticed.
 *
 * Second job: every comment that goes into the downloaded project must have
 * a Turkish translation in scripts/comments.tr.txt, and the table must not
 * keep comments that are no longer in the source. Anyone who changes a
 * comment and forgets its translation sees it here, with the file name.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { shippedLib } from "./shipped-files.mjs";
import { translateFile, readTable, TABLE_PATH } from "./comments.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = readFileSync(join(ROOT, "lib", "i18n.ts"), "utf8");

// The keys in the LABELS block
const labelsStart = src.indexOf("export const LABELS");
const block = src.slice(labelsStart, src.indexOf("\n};", labelsStart));
const table = new Set(
  [...block.matchAll(/^\s{2}(?:"([^"]+)"|([A-Za-zÇĞİÖŞÜçğıöşü_][\wÇĞİÖŞÜçğıöşü]*)):/gm)].map(
    (m) => m[1] ?? m[2],
  ),
);

/**
 * A `label:` inside defaultProps is not an interface label but block
 * CONTENT — a navigation link's text, the word on a button. It is not
 * translated; the user replaces it in their own language anyway. When the
 * defaults turned English, the check flagged eight of them as "no
 * translation".
 */
function stripDefaults(code) {
  let output = "";
  let i = 0;
  for (;;) {
    const m = /default(?:Item)?Props\s*:\s*\{/.exec(code.slice(i));
    if (!m) return output + code.slice(i);
    output += code.slice(i, i + m.index);
    let depth = 0;
    let j = i + m.index + m[0].length - 1;
    for (; j < code.length; j += 1) {
      if (code[j] === "{") depth += 1;
      else if (code[j] === "}" && (depth -= 1) === 0) break;
    }
    i = j + 1;
  }
}

const missing = new Map();
// .config.tsx too: blog.config.tsx is tsx because it carries a canvas wrapper.
for (const f of readdirSync(join(ROOT, "puck")).filter((f) => /\.config\.tsx?$/.test(f))) {
  const s = stripDefaults(readFileSync(join(ROOT, "puck", f), "utf8"));
  for (const m of s.matchAll(/label: "([^"]+)"/g)) {
    if (!table.has(m[1])) missing.set(m[1], f);
  }
  // An array item's fallback name in an empty summary shows in the interface too.
  for (const m of s.matchAll(/getItemSummary:[^\n]*\|\| "([^"]+)"/g)) {
    if (!table.has(m[1])) missing.set(m[1], f);
  }
}

/**
 * The shell check is STRUCTURAL — it does not look for Turkish letters.
 *
 * It used to, and it missed things: the notice bar's close button said
 * "Kapat", which has no Turkish character, so the check said "complete".
 * The same blind spot applied to "Sil", "Yeni" and "slayta git".
 *
 * The new rule does not depend on language: a string shown to the user
 * CANNOT be written in the source. It looks at where it comes from — it
 * must be ui(), fieldText(), bt() or a variable. That catches hard-coded
 * English strings too.
 */
/**
 * Not a hand-written list: a new panel used to fall outside the check. All
 * the components of the editor and the preview, every .tsx in puck/, the
 * fields and the storage layer.
 */
function tree(directory) {
  return readdirSync(join(ROOT, directory)).flatMap((name) => {
    const path = `${directory}/${name}`;
    return statSync(join(ROOT, path)).isDirectory() ? tree(path) : [path];
  });
}
const SHELL_FILES = [
  ...tree("app/edit"),
  ...tree("app/preview"),
  ...tree("puck"),
  "lib/storage.ts",
].filter(
  (f) =>
    !/\.config\.tsx?$/.test(f) &&
    (/\.tsx$/.test(f) || f === "lib/storage.ts" || f.startsWith("puck/fields/")),
);

/** Attributes that carry text to the user. */
const TEXT_ATTRIBUTES = ["title", "aria-label", "aria-description", "placeholder", "alt"];
/** Calls that show the text came from a translation. */
const TRANSLATION_CALL = /\b(ui|fieldText|bt|LABELS|BLOCK_DESCRIPTIONS|CATEGORY)\s*[([]/;
/**
 * Values that are NOT text to translate: numbers (viewport width),
 * addresses, file paths, technical tokens. These do not depend on the
 * language.
 */
const UNTRANSLATABLE = /^(\d+|https?:\/\/\S*|\/[\w./-]*|[\w.-]+\.(svg|png|webp|json|ts|tsx)|Kiln[\s—-]*\w*)$/;

const shell = [];
for (const file of SHELL_FILES) {
  const withoutCode = readFileSync(join(ROOT, file), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

  // 1) A JSX text node: like >Hello<. A {ui(...)} wrapper is fine.
  //    An `=>` arrow function also produces ">"; the character before it is
  //    checked to keep it out.
  for (const m of withoutCode.matchAll(/(^|[^=!<>])>\s*([A-Za-zÇĞİÖŞÜçğıöşü][^<>{}\n]{1,80}?)\s*</gm)) {
    const text = m[2].trim();
    if (!/[A-Za-zÇĞİÖŞÜçğıöşü]{2}/.test(text)) continue;
    shell.push(`${file}: JSX metni "${text}"`);
  }

  // 2) A plain string in an attribute that carries text
  for (const attr of TEXT_ATTRIBUTES) {
    for (const m of withoutCode.matchAll(new RegExp(`${attr}="([^"]{2,})"`, "g"))) {
      if (UNTRANSLATABLE.test(m[1])) continue;
      shell.push(`${file}: ${attr}="${m[1]}"`);
    }
  }

  // 3) A plain string to confirm/alert/prompt
  for (const m of withoutCode.matchAll(/\b(?:window\.)?(confirm|alert|prompt)\(\s*(["'`])/g)) {
    shell.push(`${file}: ${m[1]}() takes a plain string`);
  }

  // 4) A plain string in notice/error objects
  for (const m of withoutCode.matchAll(/\b(title|detail|message|label)\s*:\s*(["'])([^"']{2,})\2/g)) {
    // "${tr ? ... : ...}": the inside of example code picked by language (CustomBlocksPanel).
    if (TRANSLATION_CALL.test(m[3]) || UNTRANSLATABLE.test(m[3]) || m[3].startsWith("${")) continue;
    shell.push(`${file}: ${m[1]}: "${m[3]}"`);
  }
}

if (shell.length) {
  console.error(`[i18n] the editor shell has ${shell.length} hard-coded strings:`);
  shell.forEach((k) => console.error(`  · ${k}`));
  process.exit(1);
}

if (missing.size) {
  console.error(`[i18n] ${missing.size} labels have no English translation (lib/i18n.ts · LABELS):`);
  for (const [label, file] of missing) console.error(`  · "${label}"  (${file})`);
  process.exit(1);
}

// Turkish translations of the comments in shipped files
function files(directory) {
  return readdirSync(join(ROOT, directory)).flatMap((name) => {
    const path = `${directory}/${name}`;
    return statSync(join(ROOT, path)).isDirectory() ? files(path) : [path];
  });
}
const toTranslate = [
  ...files("blocks").filter((f) => f !== "blocks/index.ts"),
  ...new Set([...shippedLib(), ...shippedLib(undefined, "astro")]),
  ...files("template"),
];
const commentTable = readTable();
const commentIssues = [];
let commentCount = 0;
for (const f of toTranslate) {
  let result;
  try {
    result = translateFile(readFileSync(join(ROOT, f), "utf8"), f, commentTable);
  } catch (e) {
    commentIssues.push(e.message);
    continue;
  }
  commentCount += result.changes.length;
  for (const m of result.missing) commentIssues.push(`${f}: no Turkish translation → ${m.split("\n")[0]}`);
  for (const m of result.extra) commentIssues.push(`${f}: no longer in the source → ${m.split("\n")[0]}`);
}
for (const f of commentTable.keys()) {
  if (!toTranslate.includes(f)) commentIssues.push(`${f}: in the table but not a shipped file`);
}
if (commentIssues.length) {
  console.error(`[i18n] ${commentIssues.length} comment issues (${TABLE_PATH}):`);
  commentIssues.forEach((k) => console.error(`  · ${k}`));
  process.exit(1);
}

console.log(`[i18n] ${table.size} labels · every label in the config files has a translation`);
console.log(`[i18n] ${commentCount} comments · every shipped comment has a Turkish translation`);

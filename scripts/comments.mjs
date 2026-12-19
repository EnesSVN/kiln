/**
 * Finds the comments in the shipped files and reads the translation table.
 *
 * The downloaded project's comments follow the site's language: the
 * source comments are English, their Turkish translations are in
 * scripts/comments.tr.txt. The code never changes — only the comment ranges
 * are swapped, and verify:export checks that separately (the comment-free
 * code is byte for byte the same in both languages).
 *
 * BELONGS TO THE STUDIO, runs in Node (typescript devDependency). The only
 * thing that reaches the browser is the ready ranges bundle.mjs computes
 * from here; the TypeScript compiler does not go into the editor bundle.
 *
 * Used by: scripts/bundle.mjs, scripts/i18n-check.mjs,
 * scripts/verify-export.mjs.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const TABLE_PATH = "scripts/comments.tr.txt";

/** The file's comment syntax — looked up with the .tpl extension dropped. */
export function commentKind(path) {
  const name = path.replace(/\.tpl$/, "");
  if (/\.(ts|tsx|mjs|js)$/.test(name)) return "ts";
  if (/\.astro$/.test(name)) return "astro";
  if (/\.css$/.test(name)) return "css";
  if (/(^|\/)(env\.example|gitignore)$/.test(name)) return "hash";
  return null;
}

/** The start of the line a position in the source is on. */
function lineStart(src, pos) {
  return src.lastIndexOf("\n", pos - 1) + 1;
}

/**
 * TypeScript comment ranges.
 *
 * With the compiler's tree, not with a regex as in the browser: so strings
 * containing "https://", regular expressions containing // and JSX text are
 * not taken for comments. The whitespace before/after every node and token
 * in the tree is scanned, then false matches falling inside strings and JSX
 * text are weeded out.
 */
function tsRanges(src, path) {
  const name = path.replace(/\.tpl$/, "");
  const kind = name.endsWith(".tsx") ? ts.ScriptKind.TSX : name.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.JS;
  const sf = ts.createSourceFile(name, src, ts.ScriptTarget.Latest, true, kind);

  const found = new Map();
  const forbidden = [];
  const add = (ranges) => {
    for (const r of ranges ?? []) found.set(r.pos, r);
  };
  const isText = (n) =>
    ts.isJsxText(n) ||
    ts.isStringLiteral(n) ||
    ts.isNoSubstitutionTemplateLiteral(n) ||
    ts.isTemplateHead(n) ||
    ts.isTemplateMiddle(n) ||
    ts.isTemplateTail(n) ||
    ts.isRegularExpressionLiteral(n);

  const walk = (node) => {
    // The JSDoc tree is the comment ITSELF: if the strings of the type
    // expressions inside it ("import('next')") counted as forbidden zones, the
    // comment would be weeded out.
    if (node.kind >= ts.SyntaxKind.FirstJSDocNode && node.kind <= ts.SyntaxKind.LastJSDocNode) return;
    if (isText(node)) forbidden.push([node.getStart(sf), node.end]);
    else add(ts.getLeadingCommentRanges(src, node.pos));
    add(ts.getTrailingCommentRanges(src, node.end));
    for (const c of node.getChildren(sf)) walk(c);
  };
  walk(sf);

  return [...found.values()]
    .filter((r) => !forbidden.some(([a, b]) => r.pos < b && r.end > a))
    .map((r) => ({ start: r.pos, end: r.end, singleLine: r.kind === ts.SyntaxKind.SingleLineCommentTrivia }))
    .sort((a, b) => a.start - b.start);
}

/**
 * .astro: only the TypeScript between the leading --- ... ---. Templates
 * keep their comments in that section; a comment in the HTML part would go
 * to every visitor's page.
 */
function astroRanges(src) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(src);
  if (!m) return [];
  const start = m.index + m[0].indexOf(m[1]);
  return tsRanges(m[1], "on-madde.ts").map((r) => ({ ...r, start: r.start + start, end: r.end + start }));
}

/** CSS: every /* ... *\/ outside a string is a comment. */
function cssRanges(src) {
  const out = [];
  let quote = null;
  for (let i = 0; i < src.length; i += 1) {
    const c = src[i];
    if (quote) {
      if (c === "\\") i += 1;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === "/" && src[i + 1] === "*") {
      const last = src.indexOf("*/", i + 2);
      if (last === -1) throw new Error("[comments] kapanmayan CSS yorumu");
      out.push({ start: i, end: last + 2, singleLine: false });
      i = last + 1;
    }
  }
  return out;
}

/** Lines starting with # (.env.example, .gitignore). */
function hashRanges(src) {
  const out = [];
  const re = /^[ \t]*#.*$/gm;
  let m;
  while ((m = re.exec(src)) !== null) {
    const start = m.index + m[0].indexOf("#");
    out.push({ start: start, end: m.index + m[0].length, singleLine: true });
  }
  return out;
}

/**
 * The translation units in a file: { start, end, indent, text }.
 *
 * Consecutive // lines count as ONE unit: sentences are split across
 * lines, and translating line by line would produce half sentences. text
 * is kept with its indentation removed; the table is written in this form
 * too.
 */
export function commentUnits(src, path) {
  const kind = commentKind(path);
  if (!kind) return [];
  const ranges =
    kind === "ts"
      ? tsRanges(src, path)
      : kind === "astro"
        ? astroRanges(src)
        : kind === "css"
          ? cssRanges(src)
          : hashRanges(src);

  const units = [];
  for (const r of ranges) {
    const ownLine = /^[ \t]*$/.test(src.slice(lineStart(src, r.start), r.start));
    const columns = r.start - lineStart(src, r.start);
    const prev = units[units.length - 1];
    if (
      prev &&
      prev.singleLine &&
      r.singleLine &&
      prev.ownLine &&
      ownLine &&
      prev.columns === columns &&
      /^[ \t]*\r?\n[ \t]*$/.test(src.slice(prev.end, r.start))
    ) {
      prev.end = r.end;
      continue;
    }
    units.push({ ...r, columns, ownLine });
  }

  return units.map((b) => {
    const start = lineStart(src, b.start);
    const before = src.slice(start, b.start);
    // The indentation of the following lines: the indentation of the line the
    // comment is on. For comments that start after code, like {/* ... */}, the
    // closing line is aligned to the line, not the column; going by the column
    // shifted it.
    const indent = before.match(/^[ \t]*/)[0];
    return { start: b.start, end: b.end, indent, text: dedent(src.slice(b.start, b.end), indent) };
  });
}

/**
 * Drops the indentation, and trailing whitespace too: an editor opening the
 * table may remove it by itself, and the key should still match.
 */
function dedent(text, indent) {
  return text
    .split("\n")
    .map((line, i) => (i > 0 && line.startsWith(indent) ? line.slice(indent.length) : line).trimEnd())
    .join("\n");
}

export function indentText(text, indent) {
  return text
    .split("\n")
    .map((line, i) => (i > 0 && line ? indent + line : line))
    .join("\n");
}

/**
 * scripts/comments.tr.txt -> Map<path, Map<english, turkish>>
 *
 * Format:
 *   === blocks/CTA/CTA.tsx
 *   --- en
 *   // English comment
 *   --- tr
 *   // Türkçe yorum
 *
 * Everything before the first "===" line is a description. Trailing blank
 * lines of each text are dropped; blank lines inside it are kept.
 */
export function readTable(text = readFileSync(join(ROOT, TABLE_PATH), "utf8")) {
  const table = new Map();
  let file = null;
  let field = null;
  let source = [];
  let target = [];
  const close = () => {
    if (!file || field === null) return;
    const s = source.map((x) => x.trimEnd()).join("\n").replace(/\s+$/, "");
    const t = target.map((x) => x.trimEnd()).join("\n").replace(/\s+$/, "");
    if (!s || !t) throw new Error(`[comments] ${file}: empty translation pair:\n${s || t}`);
    if (!table.has(file)) table.set(file, new Map());
    if (table.get(file).has(s)) throw new Error(`[comments] ${file}: the same comment twice:\n${s}`);
    table.get(file).set(s, t);
    source = [];
    target = [];
    field = null;
  };

  for (const line of text.split("\n")) {
    if (line.startsWith("=== ")) {
      close();
      file = line.slice(4).trim();
    } else if (line === "--- en") {
      close();
      field = "en";
    } else if (line === "--- tr") {
      if (field !== "en") throw new Error(`[comments] ${file}: "--- tr" without "--- en" before it`);
      field = "tr";
    } else if (field === "en") source.push(line);
    else if (field === "tr") target.push(line);
  }
  close();
  return table;
}

/** Checks that the translation uses the same syntax as the comment it replaces and is closed. */
export function translationError(tr, en, path) {
  const lines = en.split("\n");
  if (en.includes("{{")) return "{{ would be taken for a template variable";
  if (commentKind(path) === "hash") {
    return lines.every((s) => s.trimStart().startsWith("#")) ? null : "every line must start with #";
  }
  if (tr.startsWith("//")) {
    return lines.every((s) => s.trimStart().startsWith("//")) ? null : "every line must start with //";
  }
  if (!en.startsWith("/*") || !en.endsWith("*/")) return "must start with /* and end with */";
  if (en.slice(2, -2).includes("*/")) return "*/ in the middle closes the comment early";
  return null;
}

/**
 * A file's Turkish comment changes: [[start, end, text], ...] and the
 * comments that have no translation. The text is already indented, ready
 * to put in place.
 */
export function translateFile(src, path, table) {
  const translations = table.get(path) ?? new Map();
  const changes = [];
  const missing = [];
  const getUsed = new Set();
  for (const b of commentUnits(src, path)) {
    const en = translations.get(b.text);
    if (en === undefined) {
      missing.push(b.text);
      continue;
    }
    getUsed.add(b.text);
    const error = translationError(b.text, en, path);
    if (error) throw new Error(`[comments] ${path}: ${error}:\n${en}`);
    changes.push([b.start, b.end, indentText(en, b.indent)]);
  }
  const extra = [...translations.keys()].filter((k) => !getUsed.has(k));
  return { changes, missing, extra };
}

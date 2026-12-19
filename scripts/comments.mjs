/**
 * Çıktıya giden dosyalardaki yorumları bulur ve çeviri tablosunu okur.
 *
 * İndirilen projenin yorumları sitenin dilinde çıkıyor: kaynaktaki comments
 * Türkçe, İngilizceleri scripts/comments.en.txt'te. Kod hiç değişmiyor —
 * yalnızca yorum aralıkları yer değiştiriyor ve verify:export bunu ayrıca
 * doğruluyor (yorumsuz kod iki dilde de bayt bayt aynı).
 *
 * STUDIO'YA AİT, Node'da koşar (typescript devDependency). Tarayıcıya giden
 * tek şey bundle.mjs'in buradan hesapladığı hazır aralıklar; TypeScript
 * derleyicisi editör paketine girmez.
 *
 * Kullananlar: scripts/bundle.mjs, scripts/i18n-check.mjs,
 * scripts/verify-export.mjs.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const TABLE_PATH = "scripts/comments.tr.txt";

/** Dosyanın yorum sözdizimi — .tpl uzantısı atılarak bakılır. */
export function commentKind(path) {
  const name = path.replace(/\.tpl$/, "");
  if (/\.(ts|tsx|mjs|js)$/.test(name)) return "ts";
  if (/\.astro$/.test(name)) return "astro";
  if (/\.css$/.test(name)) return "css";
  if (/(^|\/)(env\.example|gitignore)$/.test(name)) return "hash";
  return null;
}

/** Kaynakta konumun bulunduğu satırın başı. */
function lineStart(src, pos) {
  return src.lastIndexOf("\n", pos - 1) + 1;
}

/**
 * TypeScript yorum aralıkları.
 *
 * Tarayıcıdaki gibi regex ile değil, derleyicinin ağacıyla: "https://" içeren
 * dizeler, // içeren düzenli ifadeler ve JSX metni yorum sanılmasın. Ağaçtaki
 * her düğümün ve sözcüğün önündeki/arkasındaki boşluk taranıyor, sonra dize
 * ve JSX metni içine düşen yanlış eşleşmeler ayıklanıyor.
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
    // JSDoc ağacı yorumun KENDİSİ: içindeki tip ifadelerinin dizeleri
    // ("import('next')") yasak bölge sayılırsa yorum ayıklanırdı.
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
 * .astro: yalnızca baştaki --- ... --- arasındaki TypeScript. Şablonlarda
 * yorum o bölümde tutuluyor; HTML kısmındaki yorum her ziyaretçinin
 * sayfasına giderdi.
 */
function astroRanges(src) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(src);
  if (!m) return [];
  const start = m.index + m[0].indexOf(m[1]);
  return tsRanges(m[1], "on-madde.ts").map((r) => ({ ...r, start: r.start + start, end: r.end + start }));
}

/** CSS: dize dışındaki her /* ... *\/ bir yorum. */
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

/** # ile başlayan satırlar (.env.example, .gitignore). */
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
 * Dosyadaki çeviri birimleri: { start, end, girinti, metin }.
 *
 * Alt alta duran // satırları TEK birim sayılır: cümleler satırlara bölünüyor,
 * satır satır çevirmek yarım cümleler üretirdi. metin girintisi atılmış
 * haliyle tutulur; tablo da bu biçimde yazılıyor.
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
    // Sonraki satırların girintisi: yorumun bulunduğu satırın girintisi.
    // {/* ... */} gibi kodun arkasından başlayan yorumlarda kapanış satırı
    // sütuna değil satıra hizalı; sütunu esas almak onu kaydırıyordu.
    const indent = before.match(/^[ \t]*/)[0];
    return { start: b.start, end: b.end, indent, text: dedent(src.slice(b.start, b.end), indent) };
  });
}

/**
 * Girintiyi atar, satır sonu boşluklarını da: tabloyu açan bir editör onları
 * kendiliğinden silebiliyor, anahtar yine de eşleşsin.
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

/** Çevirinin, yerine geçtiği yorumla aynı sözdiziminde ve kapalı olduğunu denetler. */
export function translationError(tr, en, path) {
  const lines = en.split("\n");
  if (en.includes("{{")) return "{{ şablon değişkeni sanılır";
  if (commentKind(path) === "hash") {
    return lines.every((s) => s.trimStart().startsWith("#")) ? null : "her satır # ile başlamalı";
  }
  if (tr.startsWith("//")) {
    return lines.every((s) => s.trimStart().startsWith("//")) ? null : "her satır // ile başlamalı";
  }
  if (!en.startsWith("/*") || !en.endsWith("*/")) return "/* ile başlayıp */ ile bitmeli";
  if (en.slice(2, -2).includes("*/")) return "ortada */ var, yorum erken kapanır";
  return null;
}

/**
 * Bir dosyanın İngilizce yorum değişiklikleri: [[start, end, metin], ...]
 * ve çevirisi bulunmayan comments. Metin girintisi verilmiş, yerine
 * konmaya hazır haldedir.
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

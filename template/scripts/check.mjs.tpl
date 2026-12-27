#!/usr/bin/env node
/**
 * Checks content/site.json against content/site.schema.json, with the
 * blog posts and collection entries in content/collections/.
 *
 *   npm run check
 *
 * Run it after editing the content by hand (or after a merge): it names
 * each problem with its place in the file and its line, and exits with 1
 * if the site would not build or would render wrong. Warnings (a link to a
 * page that does not exist, a field no block reads) do not fail it.
 *
 * Plain Node, no dependencies. The schema next to the content is the
 * contract; this file only reads it.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT = "content/site.json";
const SCHEMA = "content/site.schema.json";

const TEXT = {
  en: {
    readFailed: (path) => `cannot read ${path}`,
    conflict: (line) => `line ${line} has a git merge conflict marker; resolve the conflict first`,
    syntax: (msg, line, col) => `not valid JSON at line ${line}, column ${col}: ${msg}`,
    type: (want, got) => `expected ${want}, found ${got}`,
    enum: (values) => `must be one of ${values}`,
    const: (value) => `must be ${value}`,
    required: (key) => `"${key}" is missing`,
    minimum: (n) => `must be at least ${n}`,
    maximum: (n) => `must be at most ${n}`,
    minItems: (n) => `needs at least ${n} items`,
    maxItems: (n) => `takes at most ${n} items`,
    maxLength: (n) => `is longer than ${n} characters`,
    minLength: (n) => `must not be empty`,
    pattern: () => `has a form that is not allowed`,
    anyOf: () => `does not match any allowed form`,
    unknownBlock: (type, known) => `the block type "${type}" is not in this project (its blocks: ${known})`,
    notAllowed: (type, allowed) => `a ${type} block cannot go here (allowed: ${allowed})`,
    homeCount: (n) => `the site needs exactly one home page (slug ""); it has ${n}`,
    slugInvalid: (slug) => `the page address "${slug}" may only hold lowercase letters, digits and dashes`,
    slugReserved: (slug) => `the page address "${slug}" is reserved`,
    slugTaken: (slug) => `the page address "${slug}" is used twice`,
    altHome: (code) => `the second language "${code}" has no home page (slug "${code}")`,
    translationOf: (slug) => `translates "${slug}", which is not a page of the first language`,
    nodeIdTwice: (id) => `the block id "${id}" is used twice on this page`,
    date: (date) => `"${date}" is not a date (YYYY-MM-DD)`,
    missingFile: (path) => `the file public${path} does not exist`,
    deadLink: (href) => `links to ${href}, which is not a page of this site`,
    entriesInSiteJson: (name) => `the entries of "${name}" written in content/site.json are not built; an entry is a file of its own in content/collections/${name}/`,
    entryPagesNoRoute: (name) => `"pages" is on, but this project has no entry page route for "${name}"; turn entry pages on in the studio and download again`,
    notAPost: () => `this file is in the blog's folder but has no "post": { "date": "YYYY-MM-DD" }; it is built as an ordinary page and left out of the blog list`,
    postFolder: (folder) => `"${folder}" is not the site's second language; a post can sit only in the second language's folder, and this one is not read`,
    unknownField: (key) => `"${key}" is not a field of this block; it is ignored`,
    setAside: (type) => `the ${type} block is kept in the content but not shown: this project has no working code for it`,
    noCollection: (name) => `shows the collection "${name}", which the site does not define`,
    unknownCollection: (name) => `content/collections/${name} is not a collection of the site (add it to "collections" in content/site.json); its files are not read`,
    entryLimit: (count, limit) => `${count} entries; the site builds, but the editor loads only the first ${limit} (by file name) when the project is imported`,
    entrySlug: (slug) => `the file name "${slug}" may only hold lowercase letters, digits and dashes`,
    entryReserved: (slug) => `"${slug}" cannot be an entry's name: its address is taken by the site itself; rename the file`,
    entryNotObject: () => `an entry file must hold one object`,
    fieldType: (want) => `expected ${want}`,
    fieldOption: (values) => `must be one of ${values}`,
    imageAlt: () => `the image needs a description (alt)`,
    unknownEntryField: (key) => `"${key}" is not a field of this collection; it is not shown`,
    fieldKinds: { text: "text", textarea: "text", link: "an address (text)", number: "a number", boolean: "true or false", date: "a date (YYYY-MM-DD)", image: '{ "src": "...", "alt": "..." }', select: "one of the options" },
    line: (n) => `line ${n}`,
    summary: (errors, warnings) => `${errors} errors, ${warnings} warnings`,
    ok: (warnings) => (warnings ? `content/site.json is valid (${warnings} warnings)` : "content/site.json is valid"),
    kinds: { string: "text", number: "a number", integer: "a whole number", boolean: "true or false", object: "an object", array: "a list", null: "null" },
  },
  tr: {
    readFailed: (path) => `${path} okunamadı`,
    conflict: (line) => `${line}. satırda git birleştirme çatışması işareti var; önce çatışmayı çözün`,
    syntax: (msg, line, col) => `${line}. satır ${col}. sütunda geçersiz JSON: ${msg}`,
    type: (want, got) => `${want} olmalı, ${got} bulundu`,
    enum: (values) => `şunlardan biri olmalı: ${values}`,
    const: (value) => `${value} olmalı`,
    required: (key) => `"${key}" eksik`,
    minimum: (n) => `en az ${n} olmalı`,
    maximum: (n) => `en çok ${n} olmalı`,
    minItems: (n) => `en az ${n} öğe gerekiyor`,
    maxItems: (n) => `en çok ${n} öğe alır`,
    maxLength: (n) => `${n} karakterden uzun`,
    minLength: () => `boş olmamalı`,
    pattern: () => `izin verilmeyen bir biçimde`,
    anyOf: () => `izin verilen biçimlerin hiçbirine uymuyor`,
    unknownBlock: (type, known) => `"${type}" blok türü bu projede yok (projedeki bloklar: ${known})`,
    notAllowed: (type, allowed) => `${type} bloğu buraya konamaz (izin verilenler: ${allowed})`,
    homeCount: (n) => `sitede tam bir ana sayfa (slug "") olmalı; ${n} tane var`,
    slugInvalid: (slug) => `"${slug}" sayfa adresinde yalnız küçük harf, rakam ve tire olabilir`,
    slugReserved: (slug) => `"${slug}" sayfa adresi ayrılmış`,
    slugTaken: (slug) => `"${slug}" sayfa adresi iki kez kullanılmış`,
    altHome: (code) => `ikinci dilin ("${code}") ana sayfası yok (slug "${code}")`,
    translationOf: (slug) => `"${slug}" sayfasını çeviriyor, ama o ilk dilin bir sayfası değil`,
    nodeIdTwice: (id) => `"${id}" blok kimliği bu sayfada iki kez kullanılmış`,
    date: (date) => `"${date}" bir tarih değil (YYYY-AA-GG)`,
    missingFile: (path) => `public${path} dosyası yok`,
    deadLink: (href) => `${href} adresine bağlanıyor, ama sitede böyle bir sayfa yok`,
    entriesInSiteJson: (name) => `"${name}" için content/site.json içine yazılan girişler siteye girmez; her giriş content/collections/${name}/ içinde ayrı bir dosyadır`,
    entryPagesNoRoute: (name) => `"pages" açık, ama bu projede "${name}" için giriş sayfası yolu yok; giriş sayfalarını stüdyoda açıp yeniden indirin`,
    notAPost: () => `bu dosya blogun klasöründe ama "post": { "date": "YYYY-AA-GG" } alanı yok; sıradan bir sayfa olarak derlenir ve blog listesinde görünmez`,
    postFolder: (folder) => `"${folder}" sitenin ikinci dili değil; bir yazı yalnızca ikinci dilin klasöründe durabilir, bu dosya okunmuyor`,
    unknownField: (key) => `"${key}" bu bloğun bir alanı değil; okunmuyor`,
    setAside: (type) => `${type} bloğu içerikte duruyor ama gösterilmiyor: bu projede onun çalışan kodu yok`,
    noCollection: (name) => `"${name}" koleksiyonunu gösteriyor, ama sitede böyle bir koleksiyon tanımlı değil`,
    unknownCollection: (name) => `content/collections/${name} sitenin bir koleksiyonu değil (content/site.json içinde "collections" listesine ekleyin); dosyaları okunmuyor`,
    entryLimit: (count, limit) => `${count} giriş var; site derlenir, ama proje içe aktarılınca editör yalnızca ilk ${limit} girişi (dosya adı sırasıyla) yükler`,
    entrySlug: (slug) => `"${slug}" dosya adında yalnız küçük harf, rakam ve tire olabilir`,
    entryReserved: (slug) => `"${slug}" bir girişin adı olamaz: bu adresi sitenin kendisi kullanıyor; dosyayı yeniden adlandırın`,
    entryNotObject: () => `bir giriş dosyası tek bir nesne tutmalı`,
    fieldType: (want) => `${want} olmalı`,
    fieldOption: (values) => `şunlardan biri olmalı: ${values}`,
    imageAlt: () => `görselin bir açıklaması (alt) olmalı`,
    unknownEntryField: (key) => `"${key}" bu koleksiyonun bir alanı değil; gösterilmiyor`,
    fieldKinds: { text: "metin", textarea: "metin", link: "bir adres (metin)", number: "sayı", boolean: "true ya da false", date: "bir tarih (YYYY-AA-GG)", image: '{ "src": "...", "alt": "..." }', select: "seçeneklerden biri" },
    line: (n) => `${n}. satır`,
    summary: (errors, warnings) => `${errors} hata, ${warnings} uyarı`,
    ok: (warnings) => (warnings ? `content/site.json geçerli (${warnings} uyarı)` : "content/site.json geçerli"),
    kinds: { string: "metin", number: "sayı", integer: "tam sayı", boolean: "true ya da false", object: "nesne", array: "liste", null: "null" },
  },
};

/* ------------------------------------------------------------ JSON with lines */

/**
 * A small JSON parser that remembers the line each value starts on, keyed
 * by its path ("pages/0/nodes/3/props/title"). JSON.parse gives neither
 * the line of a value nor, on every Node version, the line of a syntax
 * error.
 */
function parseWithLines(text) {
  const lines = new Map();
  let i = 0;
  let line = 1;
  let lineStart = 0;
  const fail = (msg) => {
    const error = new SyntaxError(msg);
    error.line = line;
    error.column = i - lineStart + 1;
    throw error;
  };
  const space = () => {
    while (i < text.length) {
      const c = text[i];
      if (c === "\n") {
        line++;
        lineStart = i + 1;
      } else if (c !== " " && c !== "\t" && c !== "\r") break;
      i++;
    }
  };
  const string = () => {
    let out = "";
    i++;
    while (i < text.length) {
      const c = text[i];
      if (c === '"') {
        i++;
        return out;
      }
      if (c === "\n") fail("unterminated string");
      // JSON.parse, and so the build, refuses a raw tab or other control character.
      if (c < " ") fail("control character in a string (write it as \\t or \\n)");
      if (c === "\\") {
        const e = text[i + 1];
        const simple = { '"': '"', "\\": "\\", "/": "/", b: "\b", f: "\f", n: "\n", r: "\r", t: "\t" };
        if (e in simple) {
          out += simple[e];
          i += 2;
        } else if (e === "u" && /^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) {
          out += String.fromCharCode(parseInt(text.slice(i + 2, i + 6), 16));
          i += 6;
        } else fail("bad escape");
        continue;
      }
      out += c;
      i++;
    }
    return fail("unterminated string");
  };
  const value = (path) => {
    space();
    lines.set(path, line);
    const c = text[i];
    if (c === "{") {
      i++;
      const obj = {};
      space();
      if (text[i] === "}") {
        i++;
        return obj;
      }
      for (;;) {
        space();
        if (text[i] !== '"') fail("expected a property name");
        const key = string();
        space();
        if (text[i] !== ":") fail('expected ":"');
        i++;
        // Kept as a key of its own: "__proto__" written as obj[key] would set the prototype.
        Object.defineProperty(obj, key, { value: value(path ? `${path}/${key}` : key), enumerable: true, writable: true, configurable: true });
        space();
        if (text[i] === ",") {
          i++;
          continue;
        }
        if (text[i] === "}") {
          i++;
          return obj;
        }
        fail('expected "," or "}"');
      }
    }
    if (c === "[") {
      i++;
      const list = [];
      space();
      if (text[i] === "]") {
        i++;
        return list;
      }
      for (;;) {
        list.push(value(path ? `${path}/${list.length}` : String(list.length)));
        space();
        if (text[i] === ",") {
          i++;
          continue;
        }
        if (text[i] === "]") {
          i++;
          return list;
        }
        fail('expected "," or "]"');
      }
    }
    if (c === '"') return string();
    const literal = /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(text.slice(i, i + 400));
    if (!literal) fail(i >= text.length ? "unexpected end of file" : `unexpected "${c}"`);
    i += literal[0].length;
    return JSON.parse(literal[0]);
  };
  const result = value("");
  space();
  if (i < text.length) fail("unexpected text after the end");
  return { data: result, lines };
}

/* ------------------------------------------------------------ JSON Schema */

const kindOf = (v) =>
  v === null ? "null" : Array.isArray(v) ? "array" : Number.isInteger(v) ? "integer" : typeof v;

/** The JSON Schema keywords the content schema uses; anything else is ignored. */
function validate(value, schema, path, root, report) {
  if (!schema || typeof schema !== "object") return;
  if (schema.$ref) {
    const target = schema.$ref
      .replace(/^#\//, "")
      .split("/")
      .reduce((node, key) => node?.[key], root);
    validate(value, target, path, root, report);
  }
  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    const kind = kindOf(value);
    const fits = types.some((t) => t === kind || (t === "number" && kind === "integer"));
    if (!fits) {
      report(path, "type", types.map((t) => T.kinds[t] ?? t).join(" / "), T.kinds[kind] ?? kind);
      return;
    }
  }
  if (schema.enum && !schema.enum.some((e) => e === value)) {
    report(path, "enum", schema.enum.map((e) => JSON.stringify(e)).join(", "));
  }
  if ("const" in schema && schema.const !== value) report(path, "const", JSON.stringify(schema.const));
  if (typeof value === "number") {
    if (typeof schema.minimum === "number" && value < schema.minimum) report(path, "minimum", schema.minimum);
    if (typeof schema.maximum === "number" && value > schema.maximum) report(path, "maximum", schema.maximum);
  }
  if (typeof value === "string") {
    if (typeof schema.minLength === "number" && value.length < schema.minLength) report(path, "minLength", schema.minLength);
    if (typeof schema.maxLength === "number" && value.length > schema.maxLength) report(path, "maxLength", schema.maxLength);
    if (schema.pattern && !new RegExp(schema.pattern, "u").test(value)) report(path, "pattern");
  }
  if (Array.isArray(value)) {
    if (typeof schema.minItems === "number" && value.length < schema.minItems) report(path, "minItems", schema.minItems);
    if (typeof schema.maxItems === "number" && value.length > schema.maxItems) report(path, "maxItems", schema.maxItems);
    const prefix = schema.prefixItems ?? [];
    value.forEach((item, i) => {
      const itemSchema = i < prefix.length ? prefix[i] : schema.items;
      if (itemSchema && itemSchema !== true) validate(item, itemSchema, [...path, i], root, report);
    });
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const key of schema.required ?? []) {
      if (!(key in value)) report(path, "required", key);
    }
    for (const [key, sub] of Object.entries(schema.properties ?? {})) {
      if (key in value) {
        validate(value[key], sub, [...path, key], root, report);
      }
    }
  }
  if (Array.isArray(schema.allOf)) schema.allOf.forEach((s) => validate(value, s, path, root, report));
  if (Array.isArray(schema.anyOf)) {
    const fits = schema.anyOf.some((s) => {
      let failed = false;
      validate(value, s, path, root, () => (failed = true));
      return !failed;
    });
    if (!fits) report(path, "anyOf");
  }
  if (schema.if) {
    let matched = true;
    validate(value, schema.if, path, root, () => (matched = false));
    if (matched && schema.then) validate(value, schema.then, path, root, report);
  }
}

/* ------------------------------------------------------------ run */

const lang = (() => {
  try {
    const raw = JSON.parse(readFileSync(join(ROOT, CONTENT), "utf8"));
    return String(raw?.meta?.lang ?? "").toLowerCase().startsWith("tr") ? "tr" : "en";
  } catch {
    return "en";
  }
})();
const T = TEXT[lang];

const errors = [];
const warnings = [];

function read(path) {
  try {
    return readFileSync(join(ROOT, path), "utf8");
  } catch {
    errors.push({ where: path, text: T.readFailed(path) });
    return null;
  }
}

function finish() {
  // The same problem can be found twice (a block's schema is checked both
  // on its own and through the list it sits in); say it once.
  for (const list of [errors, warnings]) {
    const said = new Set();
    const once = list.filter((item) => !said.has(`${item.where}\n${item.text}`) && said.add(`${item.where}\n${item.text}`));
    list.splice(0, list.length, ...once);
  }
  for (const [list, mark] of [
    [errors, "\x1b[31m✗\x1b[0m"],
    [warnings, "\x1b[33m!\x1b[0m"],
  ]) {
    for (const item of list) console.log(`${mark} ${item.where}: ${item.text}`);
  }
  if (errors.length) {
    console.log(`\n${T.summary(errors.length, warnings.length)}`);
    process.exit(1);
  }
  console.log(`\x1b[32m✓\x1b[0m ${T.ok(warnings.length)}`);
  process.exit(0);
}

const text = read(CONTENT);
const schemaText = read(SCHEMA);
if (text === null || schemaText === null) finish();

const marker = text.split("\n").findIndex((l) => /^(?:<{7}|={7}|>{7})(?: |$)/.test(l));
if (marker !== -1) {
  errors.push({ where: CONTENT, text: T.conflict(marker + 1) });
  finish();
}

let site;
let lines;
try {
  ({ data: site, lines } = parseWithLines(text));
} catch (err) {
  errors.push({ where: CONTENT, text: T.syntax(err.message, err.line, err.column) });
  finish();
}
const schema = JSON.parse(schemaText);
const rules = schema["x-rules"] ?? {};

/* ------------------------------------------------------------ blog posts */

/**
 * The blog is the collection of the kind "posts": each post is a page in a
 * file of its own, content/collections/<name>/<slug>.json (a post of the
 * second language one folder down). The posts join the pages here, so
 * every page rule holds for them too; a problem in a post is named with
 * its file and line.
 */
const COLLECTIONS = "content/collections";
/** Page index -> the post file it came from, with the lines of that file. */
const postSources = new Map();
const postsName = (Array.isArray(site?.collections) ? site.collections : []).find((c) => c?.kind === "posts")?.name;
if (typeof postsName === "string" && Array.isArray(site?.pages) && existsSync(join(ROOT, COLLECTIONS, postsName))) {
  const secondCode = typeof site?.meta?.altLang === "string" && site.meta.altLang !== site.meta.lang ? site.meta.altLang : null;
  const list = (folder) =>
    readdirSync(join(ROOT, COLLECTIONS, postsName, folder), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1));
  const files = list("").flatMap((f) =>
    f.isDirectory()
      ? list(f.name)
          .filter((g) => g.isFile() && g.name.endsWith(".json"))
          .map((g) => ({ folder: f.name, name: g.name }))
      : f.isFile() && f.name.endsWith(".json")
        ? [{ folder: "", name: f.name }]
        : [],
  );
  for (const { folder, name } of files) {
    const path = `${COLLECTIONS}/${postsName}/${folder ? `${folder}/` : ""}${name}`;
    if (folder && folder !== secondCode) {
      errors.push({ where: path, text: T.postFolder(folder) });
      continue;
    }
    const fileText = readFileSync(join(ROOT, path), "utf8");
    const conflictLine = fileText.split("\n").findIndex((l) => /^(?:<{7}|={7}|>{7})(?: |$)/.test(l));
    if (conflictLine !== -1) {
      errors.push({ where: path, text: T.conflict(conflictLine + 1) });
      continue;
    }
    let page;
    let pageLines;
    try {
      ({ data: page, lines: pageLines } = parseWithLines(fileText));
    } catch (err) {
      errors.push({ where: path, text: T.syntax(err.message, err.line, err.column) });
      continue;
    }
    if (!page || typeof page !== "object" || Array.isArray(page)) {
      errors.push({ where: path, text: T.entryNotObject() });
      continue;
    }
    if (!page.post) warnings.push({ where: path, text: T.notAPost() });
    postSources.set(site.pages.length, { path, lines: pageLines });
    // The file name is the address; a "slug" written in the file does not count.
    site.pages.push({ ...page, slug: (folder ? `${folder}/` : "") + name.slice(0, -".json".length) });
  }
}

/** A readable place: `pages[1] "About" › HeroSplit (n3) › title (line 42)`. */
function where(path) {
  // A blog post is named by its file, with the line in that file.
  const post = path[0] === "pages" ? postSources.get(path[1]) : undefined;
  if (post) return place(site.pages[path[1]], path.slice(2), post.lines, post.path);
  return place(site, path, lines, CONTENT);
}

function place(root, path, lineMap, file) {
  const parts = [];
  let node = root;
  for (let i = 0; i < path.length; i++) {
    const key = path[i];
    const parent = node;
    node = node?.[key];
    if (typeof key === "number") {
      if (path[i - 1] === "pages") parts.push(`pages[${key}] "${node?.title ?? ""}"`);
      else if (node && typeof node === "object" && typeof node.type === "string" && "props" in node) {
        parts.push(`${node.type} (${node.id ?? key})`);
      } else parts[parts.length - 1] = `${parts[parts.length - 1] ?? ""}[${key}]`;
      continue;
    }
    if (key === "pages" && i === 0 && typeof path[1] === "number") continue;
    if (key === "nodes" || (key === "props" && parent && typeof parent.type === "string")) continue;
    parts.push(key);
  }
  let lineNo;
  for (let n = path.length; n >= 0 && lineNo === undefined; n--) lineNo = lineMap.get(path.slice(0, n).join("/"));
  const at = file === CONTENT ? parts.join(" › ") || CONTENT : [file, ...parts].join(" › ");
  return lineNo ? `${at} (${T.line(lineNo)})` : at;
}

const errorAt = (path, key, ...args) => errors.push({ where: where(path), text: T[key](...args) });
const warnAt = (path, key, ...args) => warnings.push({ where: where(path), text: T[key](...args) });

validate(site, schema, [], schema, errorAt);

/** A YYYY-MM-DD date that exists: "2024-02-30" does not. */
function isRealDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const real = new Date(Date.UTC(y, m - 1, d));
  return real.getUTCFullYear() === y && real.getUTCMonth() === m - 1 && real.getUTCDate() === d;
}

const pages = Array.isArray(site?.pages) ? site.pages : [];
/** Block props schemas are the $defs named "block-<Type>". */
const blockSchemas = Object.fromEntries(
  Object.entries(schema.$defs ?? {})
    .filter(([name]) => name.startsWith("block-"))
    .map(([name, s]) => [name.slice("block-".length), s]),
);
const known = new Set(Object.keys(blockSchemas));
const custom = new Set([
  ...(rules.customBlocks ?? []),
  ...(Array.isArray(site?.custom) ? site.custom : []).map((b) => b?.name),
]);

/** Every node with its path, nested blocks too; `allowed` is the slot's list, if any. */
function* nodes(list, path, allowed) {
  if (!Array.isArray(list)) return;
  for (let i = 0; i < list.length; i++) {
    const node = list[i];
    if (!node || typeof node !== "object") continue;
    const nodePath = [...path, i];
    yield { node, path: nodePath, allowed };
    const props = blockSchemas[node.type]?.properties ?? {};
    for (const [key, sub] of Object.entries(props)) {
      if (sub?.items?.$ref === "#/$defs/node") {
        yield* nodes(node.props?.[key], [...nodePath, "props", key], sub.allowedBlocks);
      }
    }
  }
}

const homes = pages.filter((p) => p?.slug === "").length;
if (pages.length && homes !== 1) errors.push({ where: where(["pages"]), text: T.homeCount(homes) });

const second = typeof site?.meta?.altLang === "string" && site.meta.altLang !== site.meta.lang ? site.meta.altLang : null;
if (second && !pages.some((p) => p?.slug === second)) errorAt(["meta", "altLang"], "altHome", second);

const slugPattern = new RegExp(rules.slugPattern ?? "^[a-z0-9]+(?:-[a-z0-9]+)*$");
const reserved = new Set(rules.reservedSlugs ?? []);
const seen = new Set();
const firstLanguage = new Set();
pages.forEach((page, i) => {
  const slug = page?.slug;
  if (typeof slug !== "string") return;
  if (slug !== "") {
    const body = second && slug.startsWith(`${second}/`) ? slug.slice(second.length + 1) : slug;
    if (seen.has(slug)) errorAt(["pages", i, "slug"], "slugTaken", slug);
    else if (!(second && slug === second) && !slugPattern.test(body)) errorAt(["pages", i, "slug"], "slugInvalid", slug);
    else if (reserved.has(body)) errorAt(["pages", i, "slug"], "slugReserved", slug);
  }
  seen.add(slug);
  if (!(second && (slug === second || slug.startsWith(`${second}/`)))) firstLanguage.add(slug);
});
pages.forEach((page, i) => {
  if (typeof page?.translationOf === "string" && !firstLanguage.has(page.translationOf)) {
    errorAt(["pages", i, "translationOf"], "translationOf", page.translationOf);
  }
  const date = page?.post?.date;
  if (typeof date === "string" && !isRealDate(date)) errorAt(["pages", i, "post", "date"], "date", date);
});

const setAside = new Set(rules.setAside ?? []);
const knownList = [...known, ...custom].filter((t) => !setAside.has(t)).sort().join(", ");
const collectionList = Array.isArray(site?.collections) ? site.collections : [];
const collectionNames = new Set(collectionList.map((c) => c?.name));
collectionList.forEach((c, i) => {
  // The blog's posts are pages, checked with the pages above.
  if (!c || typeof c !== "object" || typeof c.name !== "string" || c.kind === "posts") return;
  if (Array.isArray(c.entries) && c.entries.length) warnAt(["collections", i, "entries"], "entriesInSiteJson", c.name);
  // The studio writes the route of a collection's entry pages; a "pages"
  // turned on by hand would make every card link to a page that is not built.
  const routes = [`app/${c.name}/[slug]/page.tsx`, `app/(site)/${c.name}/[slug]/page.tsx`, `src/pages/${c.name}/[slug].astro`];
  if (c.pages === true && !routes.some((r) => existsSync(join(ROOT, r)))) errorAt(["collections", i, "pages"], "entryPagesNoRoute", c.name);
});
pages.forEach((page, i) => {
  const ids = new Set();
  for (const { node, path, allowed } of nodes(page?.nodes, ["pages", i, "nodes"])) {
    if (typeof node.id === "string") {
      if (ids.has(node.id)) errorAt([...path, "id"], "nodeIdTwice", node.id);
      ids.add(node.id);
    }
    if (typeof node.type !== "string") continue;
    if (setAside.has(node.type)) {
      warnAt([...path, "type"], "setAside", node.type);
      continue;
    }
    if (!known.has(node.type) && !custom.has(node.type)) {
      errorAt([...path, "type"], "unknownBlock", node.type, knownList);
      continue;
    }
    if (Array.isArray(allowed) && !allowed.includes(node.type)) {
      errorAt([...path, "type"], "notAllowed", node.type, allowed.join(", "));
    }
    if (node.type === "CollectionList" && typeof node.props?.collection === "string" && node.props.collection) {
      // The block then shows its empty text; the site still builds.
      if (!collectionNames.has(node.props.collection)) warnAt([...path, "props", "collection"], "noCollection", node.props.collection);
    }
    if (node.props && typeof node.props === "object") {
      // Rule 7: a drawn image needs a description. A logo is read with the
      // site's name and a person's photo with their name, as the export does.
      const { logoImage, ...rest } = node.props;
      const named = typeof node.props.logo === "string" && node.props.logo.trim();
      const noAlt = (at) => errorAt(at, "imageAlt");
      imagesWithoutAlt(rest, [...path, "props"], noAlt);
      if (logoImage) imagesWithoutAlt(named ? { ...logoImage, alt: logoImage.alt || named } : logoImage, [...path, "props", "logoImage"], noAlt);
    }
    const props = blockSchemas[node.type]?.properties;
    if (props && node.props && typeof node.props === "object") {
      for (const key of Object.keys(node.props)) {
        if (!(key in props)) warnAt([...path, "props", key], "unknownField", key);
      }
    }
  }
});

/**
 * Calls `report` with the path of every image under `value` that is drawn
 * (it has an address) but has no description. Blocks inside a block are
 * left to their own turn.
 */
function imagesWithoutAlt(value, path, report) {
  if (Array.isArray(value)) return value.forEach((v, i) => imagesWithoutAlt(v, [...path, i], report));
  if (!value || typeof value !== "object") return;
  if (typeof value.id === "string" && typeof value.type === "string" && "props" in value) return;
  if (typeof value.src === "string" && value.src.trim() && !String(value.alt ?? "").trim()) report(path);
  const name = typeof value.author === "string" ? value.author.trim() : "";
  for (const [k, v] of Object.entries(value)) {
    if (k === "sources") continue;
    if (k === "photo" && name && v && typeof v === "object" && !Array.isArray(v)) {
      imagesWithoutAlt({ ...v, alt: v.alt || name }, [...path, k], report);
    } else imagesWithoutAlt(v, [...path, k], report);
  }
}

/** Local files and in-site links anywhere in the content. */
const pagePaths = new Set(pages.map((p) => (typeof p?.slug === "string" ? `/${p.slug}` : null)));
// An entry's own page is a page of the site too.
for (const c of collectionList) {
  if (c?.pages !== true || typeof c.name !== "string" || c.kind === "posts") continue;
  const dir = join(ROOT, "content/collections", c.name);
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir)) if (f.endsWith(".json")) pagePaths.add(`/${c.name}/${f.slice(0, -".json".length)}`);
}
(function scan(value, path) {
  if (typeof value === "string") {
    const key = path[path.length - 1];
    const isFile = /^\/[^/?#][^?#]*\.[a-z0-9]{2,5}$/i.test(value);
    if (isFile && (key === "src" || key === "ogImage" || key === "logo") && !existsSync(join(ROOT, "public", value))) {
      errorAt(path, "missingFile", value);
    } else if (key === "href" && /^\/(?!\/)/.test(value) && !isFile) {
      const target = value.split(/[?#]/)[0].replace(/\/$/, "") || "/";
      if (!pagePaths.has(target)) warnAt(path, "deadLink", value);
    }
    return;
  }
  if (Array.isArray(value)) value.forEach((v, i) => scan(v, [...path, i]));
  else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) if (k !== "custom") scan(v, [...path, k]);
  }
})(site, []);

/* ------------------------------------------------------------ collections */

/**
 * Each entry is a file, content/collections/<name>/<slug>.json, checked
 * against its collection's fields in content/site.json.
 */
const folders = existsSync(join(ROOT, COLLECTIONS))
  ? readdirSync(join(ROOT, COLLECTIONS), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
  : [];
for (const folder of folders.sort()) {
  if (folder === postsName) continue;
  const collection = collectionList.find((c) => c?.name === folder);
  if (!collection) {
    warnings.push({ where: `${COLLECTIONS}/${folder}`, text: T.unknownCollection(folder) });
    continue;
  }
  const fields = new Map((Array.isArray(collection.fields) ? collection.fields : []).map((f) => [f?.key, f]));
  const files = readdirSync(join(ROOT, COLLECTIONS, folder)).filter((f) => f.endsWith(".json")).sort();
  if (typeof rules.entryLimit === "number" && files.length > rules.entryLimit) {
    warnings.push({ where: `${COLLECTIONS}/${folder}`, text: T.entryLimit(files.length, rules.entryLimit) });
  }
  for (const file of files) {
    const path = `${COLLECTIONS}/${folder}/${file}`;
    const slug = file.slice(0, -".json".length);
    const fileText = readFileSync(join(ROOT, path), "utf8");
    if (!slugPattern.test(slug)) errors.push({ where: path, text: T.entrySlug(slug) });
    else if ((rules.entryReservedSlugs ?? []).includes(slug)) errors.push({ where: path, text: T.entryReserved(slug) });
    const conflictLine = fileText.split("\n").findIndex((l) => /^(?:<{7}|={7}|>{7})(?: |$)/.test(l));
    if (conflictLine !== -1) {
      errors.push({ where: path, text: T.conflict(conflictLine + 1) });
      continue;
    }
    let entry;
    let entryLines;
    try {
      ({ data: entry, lines: entryLines } = parseWithLines(fileText));
    } catch (err) {
      errors.push({ where: path, text: T.syntax(err.message, err.line, err.column) });
      continue;
    }
    const at = (key) => `${path} › ${key} (${T.line(entryLines.get(key) ?? 1)})`;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      errors.push({ where: path, text: T.entryNotObject() });
      continue;
    }
    for (const [key, value] of Object.entries(entry)) {
      const field = fields.get(key);
      if (!field) {
        warnings.push({ where: at(key), text: T.unknownEntryField(key) });
        continue;
      }
      if (value === null || value === "") continue;
      const fits = {
        text: typeof value === "string",
        textarea: typeof value === "string",
        link: typeof value === "string",
        number: typeof value === "number" && Number.isFinite(value),
        boolean: typeof value === "boolean",
        date: isRealDate(value),
        image: !!value && typeof value === "object" && !Array.isArray(value) && typeof value.src === "string",
        select: typeof value === "string" && (field.options ?? []).includes(value),
      }[field.type];
      if (fits === false) {
        if (field.type === "select" && typeof value === "string") {
          errors.push({ where: at(key), text: T.fieldOption((field.options ?? []).map((o) => JSON.stringify(o)).join(", ")) });
        } else errors.push({ where: at(key), text: T.fieldType(T.fieldKinds[field.type] ?? field.type) });
        continue;
      }
      if (field.type === "image" && value.src.trim()) {
        if (!String(value.alt ?? "").trim()) errors.push({ where: at(key), text: T.imageAlt() });
        if (/^\/[^/]/.test(value.src) && !existsSync(join(ROOT, "public", value.src))) {
          errors.push({ where: at(key), text: T.missingFile(value.src) });
        }
      }
    }
  }
}

finish();

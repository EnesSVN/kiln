/**
 * Custom blocks — React components the user writes.
 *
 * The studio, the export and loading back all read the same rules; .mjs
 * because lib/export-core.mjs is plain JavaScript and runs in Node too
 * (verify). The same reason as pages-core.mjs: two copies drift apart
 * silently.
 *
 * Does NOT go into the output repo: no block or template imports this.
 *
 * A custom block is a single .tsx file:
 *
 *   import { Reveal } from "@/lib/Reveal";
 *   export const label = "Notice box";             // name in the editor (optional)
 *   export const fields = { title: { type: "text", label: "Title" } };
 *   export const defaultProps = { title: "Hello" };
 *   export default function NoticeBox({ title, animation }) { … }
 *
 * The block's type is the name of the default-exported function. On the
 * site it lives under `site.custom` as { name, source }; in the downloaded
 * project it is the file blocks/Custom/<Name>.tsx, with the source as is.
 */

/** The folder for custom blocks in the downloaded project. */
export const CUSTOM_FOLDER = "blocks/Custom";

/**
 * Modules a custom block may import.
 *
 * All of them are files that go into every download (SHIPPED_LIB) or
 * React: a block that imports anything else does not build in the
 * downloaded project. The editor links the same modules with its own
 * copies (lib/custom-block.ts).
 */
export const ALLOWED_IMPORTS = [
  "react",
  "@/lib/Reveal",
  "@/lib/SplitText",
  "@/lib/Media",
  "@/lib/responsive",
  "@/lib/styles",
  "@/lib/block-text",
  "@/lib/types",
];

/** Field types in the right panel. image and link are Kiln's own fields. */
export const FIELD_TYPES = [
  "text",
  "textarea",
  "number",
  "select",
  "radio",
  "image",
  "link",
  "array",
  "object",
];

/** At most how many custom blocks a site has, and how many characters a block's source has. */
export const CUSTOM_LIMIT = { count: 20, size: 40000 };

/** The block's name: starts with a capital letter, made of letters and digits. */
export const CUSTOM_NAME_PATTERN = /^[A-Z][A-Za-z0-9]{1,39}$/;

/**
 * A block type this editor does not know (from another or a newer version,
 * or written by hand) is kept as long as its name is safe to use as a key:
 * "constructor" or "toString" would be found on any object.
 */
export function isForeignTypeName(type) {
  return /^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(type) && !(type in Object.prototype);
}

/** The block file's path in the downloaded project. */
export function customBlockFile(name) {
  return `${CUSTOM_FOLDER}/${name}.tsx`;
}

/** Drop comments: so example code in comments does not count against the rules. Strings are left alone. */
function stripComments(src) {
  let output = "";
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    const s = src[i + 1];
    if (c === "/" && s === "*") {
      const last = src.indexOf("*/", i + 2);
      const end = last === -1 ? src.length : last + 2;
      // Keep the line count: so the error line is shown correctly.
      output += src.slice(i, end).replace(/[^\n]/g, " ");
      i = end;
    } else if (c === "/" && s === "/" && src[i - 1] !== ":") {
      const last = src.indexOf("\n", i);
      const end = last === -1 ? src.length : last;
      output += " ".repeat(end - i);
      i = end;
    } else if (c === '"' || c === "'" || c === "`") {
      // Skip the string as is (a // inside it is not a comment).
      let j = i + 1;
      while (j < src.length && src[j] !== c) j += src[j] === "\\" ? 2 : 1;
      output += src.slice(i, j + 1);
      i = j + 1;
    } else {
      output += c;
      i += 1;
    }
  }
  return output;
}

/** The line number (from 1) of a position in the source. */
function line(src, position) {
  return src.slice(0, position).split("\n").length;
}

/**
 * The block's name: `export default function Name`. Null if there is none.
 *
 * The default export could be an arrow function or anonymous; since the
 * name is the block's type ("type" in site.json), a named function is
 * required here.
 */
export function customBlockName(source) {
  const m = /export\s+default\s+function\s+([A-Za-z_$][\w$]*)/.exec(stripComments(source ?? ""));
  return m ? m[1] : null;
}

/** `from "x"`, side-effect `import "x"`, `import("x")` and `require("x")`. */
function importsOf(clean) {
  const found = [];
  const patterns = [
    /\bfrom\s*["']([^"']+)["']/g,
    /\bimport\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
    /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const d of patterns) {
    let m;
    while ((m = d.exec(clean)) !== null) found.push({ module: m[1], position: m.index });
  }
  return found;
}

/**
 * resp(prop, "prefix") calls. The export extracts the spacing classes the
 * site produces from them (the same format as scripts/bundle.mjs ·
 * extractRespUsage). A call that cannot be parsed goes into the `failed`
 * list.
 *
 * @param {string} source
 * @returns {{ usage: [string, string][], failed: number[] }}
 */
export function customRespUsage(source) {
  const clean = stripComments(source ?? "");
  /** @type {[string, string][]} */
  const usage = [];
  const found = new Set();
  const strict = /resp\(\s*([A-Za-z_$][\w$]*)\s*,\s*"([a-z][a-z-]*)"\s*\)/g;
  let m;
  while ((m = strict.exec(clean)) !== null) {
    found.add(m.index);
    usage.push([m[1], m[2]]);
  }
  const failed = [];
  const her = /\bresp\s*\(/g;
  while ((m = her.exec(clean)) !== null) {
    if (!found.has(m.index)) failed.push(line(clean, m.index));
  }
  return { usage, failed };
}

/**
 * Whether the source follows the rules. Without running it, only by
 * looking at the text.
 *
 * errors: the block cannot be saved or exported (the downloaded project
 * would not build, or it breaks a hard rule of CLAUDE.md).
 * warnings: the block works but breaks a rule Kiln's own blocks follow
 * (hard-coded colour, image without alt…). The user may choose it on
 * purpose.
 *
 * Each item is { code, detail?, line? }; the interface writes the text in
 * its own language.
 *
 * @param {string} source
 * @param {Iterable<string>} builtInNames Kiln's own block types.
 */
export function checkCustomBlock(source, builtInNames = []) {
  const errors = [];
  const warnings = [];
  const sourceText = typeof source === "string" ? source : "";
  const clean = stripComments(sourceText);

  if (sourceText.length > CUSTOM_LIMIT.size) {
    errors.push({ code: "tooLarge", detail: String(CUSTOM_LIMIT.size) });
  }

  const name = customBlockName(sourceText);
  if (!name) {
    errors.push({ code: "nameMissing" });
  } else if (!CUSTOM_NAME_PATTERN.test(name)) {
    errors.push({ code: "nameFormat", detail: name });
  } else if (new Set(builtInNames).has(name)) {
    errors.push({ code: "nameBuiltIn", detail: name });
  }

  // The downloaded project is TypeScript strict: an untyped parameter breaks
  // `next build` (implicit any). The editor does no full type check; this
  // most common mistake is caught here.
  const signature = /export\s+default\s+function\s+[A-Za-z_$][\w$]*\s*(?:<[^>]*>)?\s*\(/.exec(clean);
  if (signature) {
    let depth = 1;
    let j = signature.index + signature[0].length;
    const start = j;
    while (j < clean.length && depth > 0) {
      if (clean[j] === "(") depth += 1;
      else if (clean[j] === ")") depth -= 1;
      j += 1;
    }
    const param = clean.slice(start, j - 1).trim();
    if (param && !param.includes(":")) {
      errors.push({ code: "typeMissing", line: line(clean, signature.index) });
    }
  }

  // Rule 6: "use client" only in Carousel and the mobile menu.
  const directive = /^\s*["']use (client|server)["']/m.exec(clean);
  if (directive) {
    errors.push({ code: "useClient", detail: `use ${directive[1]}`, line: line(clean, directive.index) });
  }

  const allowed = new Set(ALLOWED_IMPORTS);
  for (const { module, position } of importsOf(clean)) {
    if (module === "react/jsx-runtime") continue;
    if (!allowed.has(module)) errors.push({ code: "importForbidden", detail: module, line: line(clean, position) });
  }

  const resp = customRespUsage(sourceText);
  for (const s of resp.failed) errors.push({ code: "respFormat", line: s });

  // Rule 2: no hard-coded colours, only theme variables.
  const color = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\s*\(/.exec(clean);
  if (color) warnings.push({ code: "hardcodedColor", detail: color[0].replace(/\s*\($/, "("), line: line(clean, color.index) });

  // Rule 7: alt and loading="lazy" are required on images. Media renders both itself.
  const imgPattern = /<img\b[^>]*>/g;
  let img;
  while ((img = imgPattern.exec(clean)) !== null) {
    if (!/\balt\s*=/.test(img[0])) {
      warnings.push({ code: "imgAlt", line: line(clean, img.index) });
    }
    if (!/\bloading\s*=/.test(img[0])) {
      warnings.push({ code: "imgLazy", line: line(clean, img.index) });
    }
  }

  // Rule 4: content is wrapped in <Reveal>, and the animation prop goes to it.
  if (name && !/<Reveal\b/.test(clean)) warnings.push({ code: "revealMissing" });

  return { name, errors, warnings };
}

/**
 * Checking the `fields` definition — the object the compiled module
 * exports. Lists problems like an unknown type or missing options.
 */
export function checkCustomFields(fields) {
  const errors = [];
  if (fields === undefined) return errors;
  if (!fields || typeof fields !== "object" || Array.isArray(fields)) {
    errors.push({ code: "fieldsNotObject" });
    return errors;
  }
  const walk = (fields, path) => {
    for (const [key, field] of Object.entries(fields)) {
      const name = path ? `${path}.${key}` : key;
      if (key === "id" || key === "lang") {
        errors.push({ code: "fieldNameReserved", detail: name });
        continue;
      }
      if (!field || typeof field !== "object" || !FIELD_TYPES.includes(field.type)) {
        errors.push({ code: "fieldType", detail: `${name}: ${field?.type ?? "?"}` });
        continue;
      }
      if ((field.type === "select" || field.type === "radio") && !Array.isArray(field.options)) {
        errors.push({ code: "fieldOptions", detail: name });
      }
      if (field.type === "array") {
        if (!field.arrayFields || typeof field.arrayFields !== "object") errors.push({ code: "fieldSubfields", detail: name });
        else walk(field.arrayFields, name);
      }
      if (field.type === "object") {
        if (!field.objectFields || typeof field.objectFields !== "object") errors.push({ code: "fieldSubfields", detail: name });
        else walk(field.objectFields, name);
      }
    }
  };
  walk(fields, "");
  return errors;
}

/**
 * The site's custom blocks, name -> source. If the source's name and the
 * record's name disagree, the source wins: the function's name in the file
 * is the block's type.
 */
export function customBlocks(site) {
  const map = new Map();
  for (const b of site?.custom ?? []) {
    if (b && typeof b.source === "string") map.set(customBlockName(b.source) ?? b.name, b.source);
  }
  return map;
}

/**
 * Rebuilds site.custom from the downloaded project's blocks/Custom/*.tsx
 * files (loading back from a zip). The name is read from the function in
 * the file; a file without a function name is skipped.
 *
 * @param {Array<{ path: string, text: string }>} files
 */
export function customBlocksFromFiles(files) {
  const result = [];
  for (const { path, text } of files) {
    if (!/(^|\/)blocks\/Custom\/[^/]+\.tsx$/.test(path)) continue;
    const name = customBlockName(text);
    if (name && CUSTOM_NAME_PATTERN.test(name) && !result.some((b) => b.name === name)) {
      result.push({ name: name, source: text });
    }
  }
  return result.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Tailwind class candidates in the source. The editor compiles only these;
 * in the downloaded project Tailwind scans the file itself anyway.
 */
export function tailwindCandidates(source) {
  return [...new Set((source ?? "").split(/[\s"'`{}()<>,;=]+/).filter((s) => s.length > 1 && s.length < 120))];
}

/** How many times a custom block is used on the site (all pages). */
export function customBlockUsage(site, name) {
  return (site?.pages ?? []).reduce((t, p) => t + p.nodes.filter((n) => n.type === name).length, 0);
}

/**
 * Writes a custom block to the site; the site object does not change, a
 * copy is returned.
 *
 * If oldName is given and the name in the source differs, the block was
 * renamed: all nodes of that type move to the new name, no content is
 * lost. Its place in the list is kept; a new block is added at the end.
 */
export function writeCustomBlock(site, source, oldName) {
  const name = customBlockName(source);
  if (!name) throw new Error("writeCustomBlock: the source has no `export default function Name`");
  const list = [...(site.custom ?? [])];
  const locale = list.findIndex((b) => b.name === (oldName ?? name));
  const record = { name: name, source };
  if (locale === -1) list.push(record);
  else list[locale] = record;
  // On a rename, if the new name already belongs to another record, that record goes.
  const custom = list.filter((b, i) => b.name !== name || i === (locale === -1 ? list.length - 1 : locale));

  const isRename = oldName && oldName !== name;
  return {
    ...site,
    custom,
    pages: isRename
      ? site.pages.map((p) => ({
          ...p,
          nodes: p.nodes.map((n) => (n.type === oldName ? { ...n, type: name } : n)),
        }))
      : site.pages,
  };
}

/** Deletes a custom block and all its uses on the site. */
export function deleteCustomBlock(site, name) {
  const custom = (site.custom ?? []).filter((b) => b.name !== name);
  return {
    ...site,
    custom: custom.length ? custom : undefined,
    pages: site.pages.map((p) => ({ ...p, nodes: p.nodes.filter((n) => n.type !== name) })),
  };
}

/**
 * The value of `export const <name> = { ... }` in a block's source, read
 * as a plain literal without running the code: keys, strings, numbers,
 * true/false/null, arrays and objects. Anything else (a variable, a
 * spread, a function call, a template with ${}) gives null, and the
 * caller does without it.
 *
 * @param {string} source
 * @param {string} name
 * @returns {Record<string, unknown> | null}
 */
export function literalExport(source, name) {
  const text = String(source ?? "");
  // Searched in a copy with comments and strings blanked out, so a
  // commented-out definition or one inside a string is not taken.
  const find = new RegExp(`\\bexport\\s+const\\s+${name}\\b[^=]*=\\s*`);
  // JSX text with an apostrophe ("Don't") can look like an open string to
  // codeOnly and hide the definition; then the text is searched with only
  // its comments blanked out, so a definition in a comment still does not count.
  const start = find.exec(codeOnly(text)) ?? find.exec(withoutComments(text));
  if (!start) return null;
  let i = start.index + start[0].length;
  const fail = () => {
    throw new SyntaxError("not a plain literal");
  };
  const space = () => {
    for (;;) {
      if (/\s/.test(text[i] ?? "")) i++;
      else if (text.startsWith("//", i)) i = text.indexOf("\n", i) === -1 ? text.length : text.indexOf("\n", i);
      else if (text.startsWith("/*", i)) i = text.indexOf("*/", i) === -1 ? fail() : text.indexOf("*/", i) + 2;
      else return;
    }
  };
  const string = () => {
    const quote = text[i++];
    let out = "";
    while (i < text.length && text[i] !== quote) {
      if (quote === "`" && text.startsWith("${", i)) fail();
      if (text[i] === "\\") {
        const next = text[i + 1];
        out += { n: "\n", t: "\t", r: "\r", "\\": "\\", "'": "'", '"': '"', "`": "`" }[next] ?? fail();
        i += 2;
      } else out += text[i++];
    }
    if (text[i] !== quote) fail();
    i++;
    return out;
  };
  const value = () => {
    space();
    const c = text[i];
    if (c === "{") {
      i++;
      const out = {};
      for (;;) {
        space();
        if (text[i] === "}") return i++, out;
        let key;
        if (text[i] === '"' || text[i] === "'") key = string();
        else {
          const m = /^[A-Za-z_$][\w$]*|^\d+/.exec(text.slice(i));
          if (!m) fail();
          key = m[0];
          i += key.length;
        }
        // "__proto__" would set the object's prototype, not a field.
        if (key === "__proto__") fail();
        space();
        if (text[i++] !== ":") fail();
        out[key] = value();
        space();
        if (text[i] === ",") i++;
        else if (text[i] !== "}") fail();
      }
    }
    if (c === "[") {
      i++;
      const out = [];
      for (;;) {
        space();
        if (text[i] === "]") return i++, out;
        out.push(value());
        space();
        if (text[i] === ",") i++;
        else if (text[i] !== "]") fail();
      }
    }
    if (c === '"' || c === "'" || c === "`") return string();
    const m = /^(-?\d+(?:\.\d+)?|true|false|null)\b/.exec(text.slice(i));
    if (!m) fail();
    i += m[0].length;
    return JSON.parse(m[0]);
  };
  try {
    const out = value();
    return out && typeof out === "object" && !Array.isArray(out) ? out : null;
  } catch {
    return null;
  }
}

/**
 * The source with its comments replaced by spaces; positions stay. Strings
 * are not followed, so "//" right after a colon (an address like
 * "https://…") is not taken for a comment.
 */
function withoutComments(text) {
  return text
    .replace(/\/\*[\s\S]*?(?:\*\/|$)/g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/(^|[^:])\/\/[^\n]*/g, (m, before) => before + " ".repeat(m.length - before.length));
}

/** The source with comments and string contents replaced by spaces; positions stay. */
function codeOnly(text) {
  let out = "";
  for (let i = 0; i < text.length; ) {
    const two = text.slice(i, i + 2);
    let end = i + 1;
    if (two === "//") end = text.indexOf("\n", i) === -1 ? text.length : text.indexOf("\n", i);
    else if (two === "/*") end = text.indexOf("*/", i + 2) === -1 ? text.length : text.indexOf("*/", i + 2) + 2;
    else if (text[i] === '"' || text[i] === "'" || text[i] === "`") {
      end = i + 1;
      while (end < text.length && text[end] !== text[i]) end += text[end] === "\\" ? 2 : 1;
      end = Math.min(end + 1, text.length);
    } else {
      out += text[i++];
      continue;
    }
    out += text.slice(i, end).replace(/[^\n]/g, " ");
    i = end;
  }
  return out;
}

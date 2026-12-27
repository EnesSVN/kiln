/**
 * Collections: the rules and the file layout, shared by the studio, the
 * export and the import.
 *
 * In the studio a collection keeps its entries in site.json. In the
 * downloaded project each entry is a file of its own,
 * content/collections/<name>/<slug>.json, holding the entry's values; the
 * file name is the slug. One file per entry keeps a git merge of two
 * people's edits apart, and adding an entry is adding a file.
 *
 * .mjs because the export (Node) reads it as well as the studio.
 * BELONGS TO THE STUDIO, does not go into the export.
 */

import { RESERVED_SLUGS } from "./pages-core.mjs";

/** A collection's name: it names a folder and the feed /<name>.json. */
export const COLLECTION_NAME_PATTERN = /^[a-z][a-z0-9-]{0,39}$/;

/** A field key: a plain identifier, so the entry files read well in code. */
export const FIELD_KEY_PATTERN = /^[a-z][A-Za-z0-9]{0,39}$/;

/** An entry's slug: the same rule as a page address. */
/**
 * Names an entry cannot have: with entry pages, "index" would be the
 * collection folder's own page (Astro writes <name>/index.html) and Next
 * keeps "opengraph-image" and "twitter-image" in a folder for its cards.
 */
export const ENTRY_SLUG_RESERVED = ["index", "opengraph-image", "twitter-image"];

export const ENTRY_SLUG_PATTERN = /^(?!(?:index|opengraph-image|twitter-image)$)[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const FIELD_TYPES = ["text", "textarea", "number", "date", "image", "link", "boolean", "select"];

export const COLLECTION_LIMIT = { collections: 20, fields: 30, entries: 1000 };

export const COLLECTIONS_FOLDER = "content/collections";

/**
 * A collection whose entries have pages takes the address /<name>/: it
 * cannot be one of the site's own routes, a folder of public/, or the
 * second language's prefix (/en/...).
 */
const ENTRY_PAGE_RESERVED = new Set([...RESERVED_SLUGS, "images", "demo", "landing", "thumbs", "fonts", "_next", "_astro"]);

/**
 * Why a collection cannot have entry pages under this name, or null.
 *
 * @param {string} name
 * @param {string | null | undefined} altLang the second language's code
 * @returns {"reserved" | "altLang" | null}
 */
export function entryPagesIssue(name, altLang) {
  if (ENTRY_PAGE_RESERVED.has(name)) return "reserved";
  if (altLang && name === altLang) return "altLang";
  return null;
}

/**
 * The collections as the studio shows them. Entry pages exist only in the
 * downloaded project, so in the preview and on the canvas a card without
 * a link of its own leads nowhere instead of to a missing address.
 *
 * @template {{ pages?: boolean }} T
 * @param {T[] | undefined} collections
 * @returns {T[] | undefined}
 */
export function withoutEntryPages(collections) {
  return collections?.map((c) => (c.pages ? { ...c, pages: undefined } : c));
}

/** The entry file's path in the downloaded project. */
export function entryFile(name, slug) {
  return `${COLLECTIONS_FOLDER}/${name}/${slug}.json`;
}

/** "content/collections/projects/kitchen.json" -> { name: "projects", slug: "kitchen" }; null otherwise. */
export function parseEntryPath(path) {
  const m = /^content\/collections\/([^/]+)\/([^/]+)\.json$/.exec(path);
  return m ? { name: m[1], slug: m[2] } : null;
}

/**
 * The site for site.json and the entry files, apart.
 *
 * @returns {{ site: object, files: Record<string, string> }}
 */
export function splitCollections(site) {
  if (!Array.isArray(site?.collections) || site.collections.length === 0) return { site, files: {} };
  const files = {};
  const collections = site.collections.map(({ entries, ...definition }) => {
    for (const entry of entries ?? []) {
      files[entryFile(definition.name, entry.slug)] = JSON.stringify(entry.data ?? {}, null, 2) + "\n";
    }
    return definition;
  });
  return { site: { ...site, collections }, files };
}

/**
 * Puts the entry files of a downloaded project back into its collections:
 * the reverse of splitCollections. A file of a collection the site does
 * not define is not read (its folder name is returned in `unknown`); a
 * file that is not valid JSON is returned in `broken`, with the parse
 * error; a file whose name is not an address-safe slug is read under one,
 * listed in `renamed`. Past the editor's limit of entries a collection,
 * the remaining files are listed in `overLimit` and not read.
 *
 * @param {any} raw the parsed content/site.json
 * @param {{ path: string, text: string }[]} files
 */
export function joinCollections(raw, files) {
  const defined = Array.isArray(raw?.collections) ? raw.collections : [];
  const names = new Set(defined.map((c) => c?.name));
  const entries = new Map();
  const unknown = new Set();
  const broken = [];
  const renamed = [];
  // Files with an address-safe name go first, so a hand-named file never
  // takes the name of one that already has it.
  const safeFirst = [...files].sort(
    (a, b) => Number(!ENTRY_SLUG_PATTERN.test(parseEntryPath(a.path)?.slug ?? "")) - Number(!ENTRY_SLUG_PATTERN.test(parseEntryPath(b.path)?.slug ?? "")),
  );
  for (const { path, text } of safeFirst) {
    const at = parseEntryPath(path);
    if (!at) continue;
    if (!names.has(at.name)) {
      unknown.add(at.name);
      continue;
    }
    let data;
    try {
      data = JSON.parse(text);
    } catch (err) {
      broken.push({ path, error: err instanceof Error ? err.message : String(err) });
      continue;
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      broken.push({ path, error: "not an object" });
      continue;
    }
    if (!entries.has(at.name)) entries.set(at.name, []);
    const list = entries.get(at.name);
    // A file named by hand ("Yeni Proje.json") keeps its entry under an
    // address-safe name; the caller says so, and the next download writes
    // the file under that name.
    let slug = at.slug;
    // The new name avoids the other files and the entries site.json keeps.
    const inSite = (defined.find((c) => c?.name === at.name)?.entries ?? []).map((e) => e?.slug);
    if (!ENTRY_SLUG_PATTERN.test(slug) || list.some((e) => e.slug === slug)) {
      slug = entrySlug(slug, [...list.map((e) => e.slug), ...inSite]);
      renamed.push({ path, slug });
    }
    list.push({ slug, data, path });
  }
  // The editor holds at most COLLECTION_LIMIT.entries entries a collection;
  // the ones past that, in name order, are left out and named: a file by
  // its path, an entry written in site.json by "site.json › name/slug".
  const overLimit = [];
  // Past the editor's limits a whole collection or field would fail the
  // check on load, and the repair would remove it with all its entries:
  // the ones past the limit are left out and named instead.
  for (const c of defined.slice(COLLECTION_LIMIT.collections)) overLimit.push(`site.json › ${c?.name}`);
  const collections = defined.slice(0, COLLECTION_LIMIT.collections).map((c) => {
    const found = entries.get(c?.name) ?? [];
    const fields = Array.isArray(c?.fields) ? c.fields : c?.fields;
    if (Array.isArray(fields)) {
      for (const f of fields.slice(COLLECTION_LIMIT.fields)) overLimit.push(`site.json › ${c?.name} › ${f?.key}`);
    }
    // An entry written in site.json under a name that is not address-safe,
    // or twice, is kept under a safe one too, rather than removed by the repair.
    const taken = found.map((f) => f.slug);
    const kept = [];
    // Address-safe names first, as with the files above.
    const safeOnes = [...(Array.isArray(c?.entries) ? c.entries : [])].sort(
      (a, b) => Number(!ENTRY_SLUG_PATTERN.test(a?.slug ?? "")) - Number(!ENTRY_SLUG_PATTERN.test(b?.slug ?? "")),
    );
    for (const e of safeOnes) {
      if (!e || typeof e !== "object" || found.some((f) => f.slug === e.slug)) continue;
      let slug = e.slug;
      if (typeof slug !== "string" || !ENTRY_SLUG_PATTERN.test(slug) || taken.includes(slug)) {
        slug = entrySlug(typeof slug === "string" ? slug : "", taken);
      }
      taken.push(slug);
      kept.push({ slug, data: e.data, from: `site.json › ${c?.name}/${e.slug}`, renamed: slug !== e.slug });
    }
    const list = [...kept, ...found].sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
    for (const e of list.slice(COLLECTION_LIMIT.entries)) overLimit.push(e.path ?? e.from);
    for (const e of list.slice(0, COLLECTION_LIMIT.entries)) if (e.renamed) renamed.push({ path: e.from, slug: e.slug });
    // The values of fields cut at the limit go with them (they are named above).
    const cut = Array.isArray(fields) ? fields.slice(COLLECTION_LIMIT.fields).map((f) => f?.key) : [];
    const keep = (data) =>
      cut.length && data && typeof data === "object" ? Object.fromEntries(Object.entries(data).filter(([k]) => !cut.includes(k))) : data;
    return {
      ...c,
      ...(Array.isArray(fields) ? { fields: fields.slice(0, COLLECTION_LIMIT.fields) } : {}),
      entries: list.slice(0, COLLECTION_LIMIT.entries).map(({ slug, data }) => ({ slug, data: keep(data) })),
    };
  });
  return {
    raw: defined.length ? { ...raw, collections } : raw,
    unknown: [...unknown].sort(),
    broken,
    // A file left out by the limit was not read under any name.
    renamed: renamed.filter((r) => !overLimit.includes(r.path)),
    overLimit,
  };
}

/**
 * Whether a value holds anything: an empty text, false, an image with
 * neither address nor alt text or a missing value holds nothing worth
 * keeping. A zero is a number like any other: an item can cost 0.
 */
export function isFilled(value) {
  if (value === undefined || value === null || value === "" || value === false) return false;
  if (typeof value === "object" && !Array.isArray(value)) {
    return [value.src, value.alt].some((part) => typeof part === "string" && part.trim() !== "");
  }
  return true;
}

/** A text that reads as a real calendar day, YYYY-MM-DD. */
const isDay = (text) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const day = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === text;
};

/**
 * A text read as a number only when it cannot mean two things: "120",
 * "-3", "12,5" or "12.50". "1.200" may be twelve hundred written the
 * Turkish way, so it is not read at all.
 */
const readNumber = (text) => {
  // "007" may be a code, not seven: a leading zero is not read either.
  if (!/^-?(0|[1-9]\d*)([.,]\d{1,2})?$/.test(text)) return NaN;
  return Number(text.replace(",", "."));
};

/**
 * The value of an entry as a choice: a short text or a number, trimmed.
 * Paragraphs and texts with a comma are not, since the choices box is
 * one line split at commas.
 *
 * @returns {string | null}
 */
export function asChoice(value) {
  const text = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "";
  return text && text.length <= 60 && !/[,\n]/.test(text) ? text : null;
}

/**
 * An entry's value carried over to a field's new type: text stays text,
 * a number or a date becomes its text, "120" becomes 120, a text that is
 * one of the options stays chosen. `kept` is false when a filled value
 * cannot be carried; the entry is then left empty (a choice gets no
 * option, not the first one).
 *
 * @param {unknown} value
 * @param {{ type: string, options?: string[] }} field the field with its new type
 * @returns {{ value: unknown, kept: boolean }}
 */
export function convertValue(value, field) {
  // An empty value stays empty: a choice gets no option and a number no 0,
  // which a card would show as a price of 0.
  const blank = field.type === "select" ? "" : emptyValue(field);
  if (!isFilled(value)) return { value: blank, kept: true };
  const lost = { value: blank, kept: false };
  switch (field.type) {
    case "textarea":
      return typeof value === "string" || typeof value === "number" ? { value: String(value), kept: true } : lost;
    case "text":
    case "link":
      // A one-line box cannot show line breaks: such a text is joined, and that counts as a change to ask about.
      if (typeof value === "string" && /\n/.test(value)) return { value: value.replace(/\s*\n\s*/g, " ").trim(), kept: false };
      return typeof value === "string" || typeof value === "number" ? { value: String(value), kept: true } : lost;
    case "number": {
      if (typeof value === "number") return { value, kept: true };
      const n = typeof value === "string" ? readNumber(value.trim()) : NaN;
      return Number.isFinite(n) ? { value: n, kept: true } : lost;
    }
    case "date":
      return typeof value === "string" && isDay(value.trim()) ? { value: value.trim(), kept: true } : lost;
    case "boolean":
      return typeof value === "boolean" ? { value, kept: true } : lost;
    case "image":
      return typeof value === "object" && value && !Array.isArray(value) && typeof value.src === "string" ? { value, kept: true } : lost;
    case "select": {
      const choice = asChoice(value);
      return choice !== null && (field.options ?? []).includes(choice) ? { value: choice, kept: true } : lost;
    }
    default:
      return lost;
  }
}

/** The empty value a new entry gets for a field. */
export function emptyValue(field) {
  switch (field?.type) {
    // Empty, not 0: a card would show an untouched price as 0.
    case "number":
      return null;
    case "boolean":
      return false;
    case "image":
      return { src: "", alt: "" };
    case "select":
      return field.options?.[0] ?? "";
    default:
      return "";
  }
}

/**
 * A collection's name from its label: address-safe, starting with a letter,
 * at most 40 characters and not one of `taken` ("2 Projects" -> "projects",
 * then "projects-2").
 *
 * @param {string} label
 * @param {Iterable<string>} taken
 */
export function collectionName(label, taken) {
  const slug = entrySlug(label, []);
  // entrySlug falls back to "entry" for a label with no Latin letters.
  const fallback = slug === "entry" && !/entry/i.test(String(label ?? ""));
  const base = (fallback ? "" : slug.replace(/^[0-9-]+/, "").slice(0, 36).replace(/-+$/, "")) || "collection";
  const used = new Set(taken);
  let name = base;
  for (let n = 2; used.has(name); n++) name = `${base}-${n}`;
  return name;
}

/** A slug for a new entry from its title, unique in the collection. */
export function entrySlug(title, taken) {
  const base =
    String(title ?? "")
      .toLocaleLowerCase("tr")
      .replace(/[çğıöşü]/g, (c) => ({ ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" })[c] ?? c)
      .replace(/ß/g, "ss")
      .normalize("NFKD")
      // The accents NFKD splits off are dropped: "Crème" -> "creme".
      .replace(/\p{M}/gu, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60)
      .replace(/-+$/, "") || "entry";
  const used = new Set([...taken, ...ENTRY_SLUG_RESERVED]);
  let slug = base;
  for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

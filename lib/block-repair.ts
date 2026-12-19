import type { Site, SiteNode } from "./types";

/**
 * Repairs block data against the block's defaults. BELONGS TO THE STUDIO,
 * does not go into the export.
 *
 * The schema does not look at a block's props (z.record(unknown)): every
 * block carries its own shape. In an imported or hand-edited JSON, when
 * `"items": "text"` or `null` arrived, the block crashed on `.map`, and a
 * missing key did not show on the canvas (Puck merges it with the default)
 * but broke the preview and the downloaded project's build.
 *
 * Rule: for every key in the default, the value's TYPE must match the
 * default's. A value of the wrong type, or null, is replaced with the
 * default (with an empty list if it is a list). A key never written is
 * left alone (blocks read absence as "don't show"); only lists and
 * sub-objects are filled with an empty value. Array items must be objects;
 * fields shared by all the sample items are filled with an empty value if
 * missing (not with sample text). Keys not in the default are left alone.
 *
 * If nothing changed, the SAME object is returned: the caller uses an
 * identity check to tell whether a save is needed.
 */

type Value = unknown;
type JsonObject = Record<string, Value>;

const isPlainObject = (v: Value): v is JsonObject =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const clone = <T>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T));

/** An empty value of the default's type: text "", number 0, array [], object with empty fields. */
function empty(sample: Value): Value {
  if (Array.isArray(sample)) return [];
  if (isPlainObject(sample)) return Object.fromEntries(Object.entries(sample).map(([k, v]) => [k, empty(v)]));
  if (typeof sample === "number") return 0;
  if (typeof sample === "boolean") return false;
  return "";
}

/**
 * The shape of array items: the fields that appear in ALL the default
 * items. A field only some items have (like `period` in pricing) counts as
 * optional; it is not added to items that lack it.
 */
function itemTemplate(sample: Value[]): JsonObject | null {
  if (!sample.length || !sample.every(isPlainObject)) return null;
  const [first, ...otherPage] = sample as JsonObject[];
  return Object.fromEntries(Object.entries(first).filter(([k]) => otherPage.every((o) => k in o)));
}

/**
 * A single value: returns it if its type matches (and its contents were
 * repaired), otherwise `fallback`. `null` counts as a value of the wrong
 * type; a missing value (undefined) is asked of `missing`.
 */
function value(v: Value, sample: Value, backup: () => Value, missing: () => Value): Value {
  if (sample === undefined || sample === null) return v;
  if (v === undefined) return missing();
  if (v === null) return backup();

  if (Array.isArray(sample)) {
    if (!Array.isArray(v)) return backup();
    const itemSample = itemTemplate(sample);
    if (!itemSample) return v;
    // A non-object item is dropped; missing fields of object items are filled with an empty value.
    let changed = false;
    const updated: Value[] = [];
    for (const item of v) {
      if (!isPlainObject(item)) {
        changed = true;
        continue;
      }
      const fill = (k: string) => empty(itemSample[k]);
      const repairedSite = obj(item, itemSample, fill, fill);
      if (repairedSite !== item) changed = true;
      updated.push(repairedSite);
    }
    return changed ? updated : v;
  }

  if (isPlainObject(sample)) {
    if (!isPlainObject(v)) return backup();
    return obj(v, sample, withDefault(sample), missingField);
  }

  // A responsive value ({ base, md?, lg? }, lib/types.ts · Responsive) may
  // stand in for a plain default; if base's type matches, it is left alone.
  if ((typeof sample === "number" || typeof sample === "string") && isPlainObject(v) && typeof v.base === typeof sample) {
    return v;
  }
  if (typeof sample === "string") {
    if (typeof v === "string") return v;
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
    return backup();
  }
  if (typeof sample === "number") return typeof v === "number" && Number.isFinite(v) ? v : backup();
  if (typeof sample === "boolean") return typeof v === "boolean" ? v : backup();
  return v;
}

/**
 * A field never written stays as it is: blocks read it as "none" (a
 * section without an anchor, empty text). Filling it with the default
 * would put sample text the user never added onto their page. The
 * exception is lists and sub-objects: their absence crashes a read like
 * `.map` or `contact.phone`. They are filled with an EMPTY value (an empty
 * list; an object whose fields are empty text). Blocks read empty text as
 * "none" too, so the visible page does not change.
 */
function missingField(k: string, sample: JsonObject): Value {
  const o = sample[k];
  return Array.isArray(o) || isPlainObject(o) ? empty(o) : undefined;
}

/**
 * The value that replaces a field of the wrong type: a copy of the
 * default. For a list, an empty list; sample items ("Your question here")
 * must not end up on the user's page.
 */
const withDefault = (sample: JsonObject) => (k: string) => (Array.isArray(sample[k]) ? [] : clone(sample[k]));

/** Repairs every key of the object that appears in the default; the same object if nothing changed. */
function obj(
  v: JsonObject,
  sample: JsonObject,
  backup: (k: string) => Value,
  missing: (k: string, sample: JsonObject) => Value,
): JsonObject {
  let result: JsonObject | null = null;
  for (const [k, o] of Object.entries(sample)) {
    const updated = value(v[k], o, () => backup(k), () => missing(k, sample));
    if (updated !== v[k]) {
      result ??= { ...v };
      result[k] = updated;
    }
  }
  return result ?? v;
}

/** A single block's props. A block whose default is unknown stays as it is. */
export function repairProps(props: JsonObject, fallback: JsonObject | undefined): JsonObject {
  if (!fallback) return props;
  const base = isPlainObject(props) ? props : {};
  const result = obj(base, fallback, withDefault(fallback), missingField);
  return result === base && base === props ? props : result;
}

/**
 * Repairs the blocks on all the site's pages. `defaults` returns
 * defaultProps by block type (from the Puck config in the editor).
 */
export function repairBlocks(site: Site, defaults: (type: string) => JsonObject | undefined): Site {
  let pagesChanged = false;
  const pages = site.pages.map((p) => {
    let changed = false;
    const nodes = p.nodes.map((n): SiteNode => {
      const props = repairProps(n.props, defaults(n.type));
      if (props === n.props) return n;
      changed = true;
      return { ...n, props };
    });
    if (!changed) return p;
    pagesChanged = true;
    return { ...p, nodes };
  });
  return pagesChanged ? { ...site, pages } : site;
}

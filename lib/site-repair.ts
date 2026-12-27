/**
 * Tries to repair a site record that does not pass the schema.
 *
 * A broken record (hand-edited JSON, a field left from an old version)
 * used to leave the user only a "Download as JSON" option; the downloaded
 * file hit the same schema and could not be loaded back. For a
 * non-technical user the site was as good as lost. Here each schema
 * problem is fixed one by one, with the least data loss, and every change
 * made is listed:
 *
 * 1. If the broken value has a default in the same place (theme colour,
 *    font, title), it goes back to the default.
 * 2. If a page address is invalid or repeated, the page gets a new
 *    address; the page and its content stay.
 * 3. If the field is optional, it is deleted.
 * 4. If it still does not pass, the innermost list item carrying the
 *    problem (block, link, custom block) is removed. The home page is never
 *    removed.
 *
 * Returns null for a record that cannot be repaired; the caller falls back
 * to the "download" option.
 *
 * BELONGS TO THE STUDIO. Does not go into the output repo.
 */
import { newId } from "./id";
import { HOME_PAGE, SITE_VERSION, migrateToPages } from "./pages-core.mjs";
import { PRESETS } from "./presets";
import { SiteSchema, dropPostsCollection, pathLine } from "./schema";
import type { Site } from "./types";

export type RepairAction = "fallback" | "path" | "deleted" | "removed";
export type Repair = { path: string; transaction: RepairAction };

type Path = PropertyKey[];

const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/** Defaults that can replace a broken value — the values of a new empty site. */
const ROOT_DEFAULTS: Record<string, unknown> = {
  version: SITE_VERSION,
  meta: { title: "Site", description: "", lang: "tr" },
  tokens: PRESETS[0].tokens,
};

/** The default for the value at the path; undefined if there is none. */
function findDefault(path: Path): unknown {
  const [a, n, b, , c] = path;
  if (path.length === 1 && a === "id") return newId();
  if (a === "pages" && typeof n === "number") {
    if (path.length === 3 && b === "title") return `Sayfa ${n + 1}`;
    if (path.length === 3 && b === "nodes") return [];
    if (path.length === 5 && b === "nodes" && c === "id") return newId();
    if (path.length === 5 && b === "nodes" && c === "props") return {};
    return undefined;
  }
  return read(ROOT_DEFAULTS, path);
}

function read(root: unknown, path: Path): unknown {
  let v = root;
  for (const k of path) {
    if (v === null || typeof v !== "object") return undefined;
    v = (v as Record<PropertyKey, unknown>)[k];
  }
  return v;
}

function write(root: unknown, path: Path, value: unknown): boolean {
  const parent = read(root, path.slice(0, -1));
  if (parent === null || typeof parent !== "object") return false;
  (parent as Record<PropertyKey, unknown>)[path[path.length - 1]] = value;
  return true;
}

const samePath = (a: Path, b: Path) => a.length === b.length && a.every((k, i) => k === b[i]);

/** Deletes the key; leaves it alone if the key is required (if deleting leaves a problem at the same place). */
function remove(root: unknown, path: Path): boolean {
  const parent = read(root, path.slice(0, -1));
  if (!isObject(parent)) return false;
  const key = path[path.length - 1] as string;
  if (!(key in parent)) return false;
  const old = parent[key];
  delete parent[key];
  const parsed = SiteSchema.safeParse(root);
  if (!parsed.success && parsed.error.issues.some((s) => samePath(s.path as Path, path))) {
    parent[key] = old;
    return false;
  }
  return true;
}

/**
 * If there is no home page, the first page becomes the home page; if
 * there are several, the extras get new addresses. If there are no pages
 * at all, an empty home page is added.
 */
function fixHomePage(root: unknown): boolean {
  const pages = read(root, ["pages"]);
  if (!Array.isArray(pages)) return false;
  if (pages.length === 0) {
    pages.push({ slug: HOME_PAGE, title: "Ana sayfa", nodes: [] });
    return true;
  }
  const homePages = pages
    .map((p, i) => (isObject(p) && p.slug === HOME_PAGE ? i : -1))
    .filter((i) => i >= 0);
  if (homePages.length === 0) {
    if (!isObject(pages[0])) return false;
    pages[0].slug = HOME_PAGE;
    return true;
  }
  if (homePages.length === 1) return false;
  for (const i of homePages.slice(1)) isNewPath(root, ["pages", i, "slug"]);
  return true;
}

/** Removes the innermost list item on the path. The home page is protected. */
function removeItem(root: unknown, path: Path): Path | null {
  for (let i = path.length - 1; i >= 0; i--) {
    if (typeof path[i] !== "number") continue;
    const list = read(root, path.slice(0, i));
    if (!Array.isArray(list)) continue;
    const item = list[path[i] as number];
    if (path[i - 1] === "pages" && i === 1 && isObject(item) && item.slug === HOME_PAGE) return null;
    list.splice(path[i] as number, 1);
    return path.slice(0, i + 1);
  }
  return null;
}

/** A pages[i].slug problem: an unused "sayfa-N" address. */
function isNewPath(root: unknown, path: Path): boolean {
  if (path.length !== 3 || path[0] !== "pages" || path[2] !== "slug") return false;
  const pages = read(root, ["pages"]);
  if (!Array.isArray(pages)) return false;
  const getUsed = new Set(pages.map((p) => (isObject(p) ? p.slug : undefined)));
  let n = (path[1] as number) + 1;
  while (getUsed.has(`sayfa-${n}`)) n++;
  return write(root, path, `sayfa-${n}`);
}

const pathText = (path: Path) => pathLine(path);

/**
 * A file written by a newer studio is never repaired: its version would be
 * "repaired" back to this one and every field this studio does not know
 * would be removed without a word. Rejecting it keeps the file whole; the
 * caller shows the schema error and the download option.
 */
export function isNewerSite(raw: unknown): boolean {
  return isObject(raw) && typeof raw.version === "number" && raw.version > (ROOT_DEFAULTS.version as number);
}

export function repairSite(raw: unknown): { site: Site; repairs: Repair[] } | null {
  if (!isObject(raw) || isNewerSite(raw)) return null;
  // The schema's preprocessing (version 1 -> pages, the posts' collection
  // dropped) is done here too, so the problem paths point at places in this copy.
  const clone: unknown = dropPostsCollection(migrateToPages(JSON.parse(JSON.stringify(raw))));
  const repairs: Repair[] = [];
  // The same operation is not tried twice on the same path: so it does not loop.
  const tried = new Set<string>();

  for (let kind = 0; kind < 200; kind++) {
    const result = SiteSchema.safeParse(clone);
    if (result.success) return { site: result.data as Site, repairs };

    const issue = result.error.issues[0];
    const path = issue.path as Path;
    const key = pathText(path);
    const attempt = (transaction: RepairAction, fn: () => boolean) => {
      if (tried.has(`${transaction}:${key}`)) return false;
      tried.add(`${transaction}:${key}`);
      if (!fn()) return false;
      repairs.push({ path: key, transaction });
      return true;
    };

    if (path.length === 1 && path[0] === "pages" && attempt("path", () => fixHomePage(clone))) continue;
    const fallback = findDefault(path);
    if (
      fallback !== undefined &&
      attempt("fallback", () => write(clone, path, JSON.parse(JSON.stringify(fallback))))
    )
      continue;
    if (attempt("path", () => isNewPath(clone, path))) continue;
    if (attempt("deleted", () => remove(clone, path))) continue;
    const removed = removeItem(clone, path);
    if (removed) {
      repairs.push({ path: pathText(removed), transaction: "removed" });
      continue;
    }
    return null;
  }
  return null;
}

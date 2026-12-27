import JSZip from "jszip";
import { blocks } from "@/blocks";
import {
  IMAGE_PREFIX,
  RestoreError,
  ZIP_LIMIT,
  usedImages,
  type RestoreResult,
  embedImages,
  assignIds,
  projectRoot,
  validateAndRepairSite,
  foreignTypes,
} from "./import-core";
import { filesLeftBehind, type LeftBehind } from "./import-left-behind";
import type { Repair } from "./site-repair";
import { contentFile, joinContent, postsFolder } from "./collections-core.mjs";
import { SITE_VERSION } from "./pages-core.mjs";
import { customBlockFile, customBlocksFromFiles } from "./custom-block-core.mjs";
import { listSites } from "./storage";
import type { Site } from "./types";
import { newId } from "./id";

/**
 * Brings a site back into the editor from a file: the studio's "Download
 * JSON" file, the downloaded project's content/site.json
 * (content/page.json in old zips) or the whole project zip. Old one-page
 * files are converted to the multi-page format in the schema
 * (lib/pages-core.mjs · migrateToPages).
 *
 * Belongs to the studio, does NOT go into the export. The real work is in
 * lib/import-core.ts.
 */

/** Zip files start with "PK\x03\x04"; we don't trust the extension. */
async function isZip(file: File): Promise<boolean> {
  const start = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  return start[0] === 0x50 && start[1] === 0x4b && start[2] === 0x03 && start[3] === 0x04;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new RestoreError("importBadJson", err instanceof Error ? err.message : String(err));
  }
}

/** An entry file holds text and paths, not image data: past this it is not read. */
const ENTRY_FILE_LIMIT = 1024 * 1024;

/** JSZip's unpacked size (an internal field; unknown if missing). */
function uncompressedSize(file: JSZip.JSZipObject): number | undefined {
  const size = (file as unknown as { _data?: { uncompressedSize?: unknown } })._data?.uncompressedSize;
  return typeof size === "number" ? size : undefined;
}

type ZipContent = {
  raw: unknown;
  images: Map<string, string>;
  /** Lists the files that will not come back, once the site is known. */
  leftBehind: (site: Site) => Promise<LeftBehind | null>;
  /** Entry files whose name was not an address-safe slug, and the slug they got. */
  renamedEntries: { path: string; slug: string }[];
  /** Entries past the editor's limit a collection, left out (a path, or "site.json › name/slug"). */
  overLimit: string[];
  /** Entry files that are not valid JSON, with the parse error; left out. */
  brokenEntries: { path: string; error: string }[];
  /** Collections that came in a site.json of a download without their entry files. */
  entriesOnlyInZip: string[];
  /** A site.json of a download came without its blog posts, which are kept only in the zip. */
  postsOnlyInZip: boolean;
  /** Folders of entry files whose collection content/site.json does not list; left out. */
  unknownCollections: string[];
};

/** A file bigger than this is not read for comparison; it counts as changed. */
const COMPARE_LIMIT = 2 * 1024 * 1024;

async function fromZip(file: File): Promise<ZipContent> {
  if (file.size > ZIP_LIMIT.size) throw new RestoreError("importTooLarge");
  const zip = await JSZip.loadAsync(file);
  const paths = Object.keys(zip.files).filter((y) => !zip.files[y].dir);
  if (paths.length > ZIP_LIMIT.file) throw new RestoreError("importTooLarge");
  const found = projectRoot(paths);
  if (found === null) throw new RestoreError("importNoPage");
  const { root, file: pageFile } = found;

  const parsed = parseJson(await zip.file(`${root}${pageFile}`)!.async("string"));
  /*
    Collection entries and blog posts are files of their own in the
    downloaded project (content/collections/<name>/<slug>.json); the posts
    go back among the pages and the entries into their collections before
    anything else reads the content, so their images are found too. A file
    that cannot be read stays out and is named in the notice.
  */
  const entryFiles: { path: string; text: string }[] = [];
  const tooLarge: { path: string; error: string }[] = [];
  // Entry files count toward the same unpacked budget as the images, and
  // one that is too large for an entry is named, not read.
  let total = 0;
  const unknownCollections = new Set<string>();
  /** The post and entry files: not files left behind, read or not. */
  const readEntries: string[] = [];
  for (const path of paths) {
    if (!path.startsWith(root)) continue;
    const rel = path.slice(root.length);
    const kind = contentFile(rel, parsed);
    // A collection site.json does not list cannot take the entries: not read, named.
    if (kind.unknown !== undefined) {
      unknownCollections.add(kind.unknown);
      readEntries.push(rel);
      continue;
    }
    if (!kind.read) continue;
    readEntries.push(rel);
    const file = zip.file(path)!;
    const size = uncompressedSize(file);
    if (size !== undefined && size > ENTRY_FILE_LIMIT) {
      tooLarge.push({ path: rel, error: "too large" });
      continue;
    }
    const text = await file.async("string");
    // With no size in the zip, the text read is measured instead.
    if (text.length > ENTRY_FILE_LIMIT) {
      tooLarge.push({ path: rel, error: "too large" });
      continue;
    }
    total += size ?? text.length;
    if (total > ZIP_LIMIT.open) throw new RestoreError("importTooLarge");
    entryFiles.push({ path: rel, text });
  }
  const joined = joinContent(parsed, entryFiles);
  joined.broken.push(...tooLarge);
  const raw = joined.raw;
  // Every post and entry file counts as handled (readEntries), also one
  // left out by the limit, one that is not valid JSON and one of a
  // collection site.json does not list: the notice names each on its own
  // line, not again among the files left behind.

  // Only public/images/ — the images the export carried from the studio.
  // Other paths like public/demo also exist in the studio's own public/
  // folder. Only the images used on the site are unpacked; the total unpacked
  // size is limited.
  const required = usedImages(raw);
  const images = new Map<string, string>();
  const prefix = `${root}public${IMAGE_PREFIX}`;
  for (const path of paths) {
    if (!path.startsWith(prefix)) continue;
    const locale = path.slice(`${root}public`.length);
    if (!required.has(locale)) continue;
    const file = zip.file(path)!;
    total += uncompressedSize(file) ?? 0;
    if (total > ZIP_LIMIT.open) throw new RestoreError("importTooLarge");
    images.set(locale, await file.async("base64"));
  }
  /*
    In the downloaded project, custom blocks are NOT in site.json but in
    their own files (blocks/Custom/<Name>.tsx): the project owner may be
    editing them there. When loading back the files are read, and the
    version in the file wins.
  */
  const customFiles: { path: string; text: string }[] = [];
  for (const path of paths) {
    if (!path.startsWith(`${root}blocks/Custom/`) || !path.endsWith(".tsx")) continue;
    customFiles.push({ path: path.slice(root.length), text: await zip.file(path)!.async("string") });
  }
  const custom = customBlocksFromFiles(customFiles);
  if (custom.length && raw && typeof raw === "object") {
    (raw as { custom?: unknown }).custom = custom;
  }
  const relative = paths.filter((p) => p.startsWith(root)).map((p) => p.slice(root.length));
  const leftBehind = async (site: Site): Promise<LeftBehind | null> => {
    // The files of your own blocks that made it into the site.
    const own = (site.custom ?? [])
      .filter((b) => customFiles.some((f) => f.path === customBlockFile(b.name) && f.text === b.source))
      .map((b) => customBlockFile(b.name));
    const restored = new Set([pageFile, ...[...images.keys()].map((p) => `public${p}`), ...own, ...readEntries]);
    try {
      // The export code is loaded only here and on download.
      const [{ buildProjectFiles }, bundle] = await Promise.all([
        import("./export-core.mjs"),
        import("@/generated/files"),
      ]);
      const target = relative.includes("astro.config.mjs") ? "astro" : "next";
      // The export core is plain JavaScript: its result is typed here.
      const written = buildProjectFiles(site, bundle, { target }) as unknown as Parameters<typeof filesLeftBehind>[0]["written"];
      return await filesLeftBehind({
        paths: relative,
        restored,
        written,
        read: async (path) => {
          const entry = zip.file(`${root}${path}`)!;
          return (uncompressedSize(entry) ?? 0) > COMPARE_LIMIT ? "" : entry.async("string");
        },
      });
    } catch (err) {
      // A site that cannot be exported as it is cannot be compared.
      console.warn("[import] could not compare the zip", err);
      return null;
    }
  };
  return {
    raw,
    images,
    leftBehind,
    renamedEntries: joined.renamed,
    overLimit: joined.overLimit,
    brokenEntries: joined.broken,
    entriesOnlyInZip: [],
    postsOnlyInZip: false,
    unknownCollections: [...unknownCollections].sort(),
  };
}

export type SiteFromFile = RestoreResult & {
  /** Was the file a zip (could the images be embedded back)? */
  zip: boolean;
  /** A record with the same id existed; the site was opened as a copy. */
  clone: boolean;
  /** Repairs made on a file that did not pass the schema; empty for a sound file. */
  repairs: Repair[];
  /** Block types this editor does not have; kept as they are. */
  foreign: string[];
  /** Files in the zip that will not come back; null if they could not be compared. */
  leftBehind: LeftBehind | null;
  /** Entry files read under a new, address-safe name. */
  renamedEntries: { path: string; slug: string }[];
  /** Entries past the editor's limit a collection, left out (a path, or "site.json › name/slug"). */
  overLimit: string[];
  /** Entry files that are not valid JSON, with the parse error; left out. */
  brokenEntries: { path: string; error: string }[];
  /** Collections that came in a site.json of a download without their entry files. */
  entriesOnlyInZip: string[];
  /** A site.json of a download came without its blog posts, which are kept only in the zip. */
  postsOnlyInZip: boolean;
  /** Folders of entry files whose collection content/site.json does not list; left out. */
  unknownCollections: string[];
  /**
   * The file was saved by an older editor version: files in its zip that
   * differ from what this version writes are expected to, so they are not
   * reported as hand edits.
   */
  olderVersion: boolean;
};

/** A site record below the current version (or with none, the first one) comes from an older editor. */
export function fromOlderVersion(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  const version = (raw as { version?: unknown }).version;
  return version === undefined || (typeof version === "number" && version < SITE_VERSION);
}

export async function siteFromFile(file: File): Promise<SiteFromFile> {
  const zip = await isZip(file);
  const { raw, images, leftBehind, renamedEntries, overLimit, brokenEntries, entriesOnlyInZip, postsOnlyInZip, unknownCollections } = zip
    ? await fromZip(file)
    : fromJson(await file.text());

  const olderVersion = fromOlderVersion(raw);
  const { site: validated, repairs } = validateAndRepairSite(raw, Object.keys(blocks));
  const result = embedImages(validated, images);
  const site = assignIds(
    result.site,
    listSites().map((s) => s.id),
    newId,
  );
  return {
    ...result,
    site,
    zip,
    clone: site.id !== result.site.id,
    repairs,
    foreign: foreignTypes(site, Object.keys(blocks)),
    leftBehind: await leftBehind(site),
    olderVersion,
    renamedEntries,
    overLimit,
    brokenEntries,
    entriesOnlyInZip,
    postsOnlyInZip,
    unknownCollections,
  };
}

/** A content/site.json on its own: its entries are inside it, held to the same limit. */
function fromJson(text: string): ZipContent {
  const raw = parseJson(text);
  const joined = joinContent(raw, []);
  // A download's content/site.json keeps only the field lists: a collection
  // with no "entries" at all has its entries in the zip's own files. The
  // blog's posts are only there too.
  const listed = (raw as { collections?: unknown })?.collections;
  const entriesOnlyInZip = Array.isArray(listed)
    ? listed
        .filter((c) => c && typeof c === "object" && !("entries" in c) && (c as { kind?: unknown }).kind !== "posts")
        .map((c) => String((c as { name?: unknown }).name))
    : [];
  const postsOnlyInZip = postsFolder(raw) !== null;
  return {
    raw: joined.raw,
    images: new Map<string, string>(),
    leftBehind: async () => ({ added: [], changed: [] }),
    renamedEntries: joined.renamed,
    overLimit: joined.overLimit,
    brokenEntries: [],
    entriesOnlyInZip,
    postsOnlyInZip,
    unknownCollections: [],
  };
}

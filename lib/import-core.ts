import { isForeignTypeName } from "./custom-block-core.mjs";
import { allNodes } from "./pages-core.mjs";
import { SiteSchema, issueLine } from "./schema";
import { type Repair, isNewerSite, repairSite } from "./site-repair";
import type { Site } from "./types";

/**
 * The pure core of bringing a downloaded project back into the editor.
 *
 * Belongs to the studio, does NOT go into the export. The part that
 * touches the browser (unzipping, reading files) is in lib/import-site.ts;
 * this works only with data, so tests can run it directly.
 *
 * Why it is needed: during export, images uploaded in the studio come out
 * as files under public/images/ and only the path
 * "/images/gorsel-….webp" stays in content/site.json (lib/export-core.mjs ·
 * externalizeImages). Those paths don't exist in the studio. If the whole
 * zip is loaded, the files are embedded back as data URIs; if only the JSON
 * is loaded, the user is told which images are missing.
 */

/** Where the export writes images — only these are embedded back. */
export const IMAGE_PREFIX = "/images/";

/**
 * Limits for loading back from a zip. There were none: every
 * public/images/* file in the zip, used on the site or not, was unpacked
 * into memory as base64; a large zip or a zip bomb could lock up the tab.
 */
export const ZIP_LIMIT = Object.freeze({
  /** The zip file itself. */
  size: 200 * 1024 * 1024,
  /** The number of files in the zip. */
  file: 5000,
  /** The total of the unpacked images (unpacked bytes). */
  open: 300 * 1024 * 1024,
});

/**
 * The "/images/…" paths the site uses: only these are unpacked from the
 * zip. Works on the raw (not yet validated) data and does not change the
 * input.
 */
export function usedImages(raw: unknown): Set<string> {
  const paths = new Set<string>();
  const walk = (v: unknown, key?: string) => {
    if (typeof v === "string") {
      if (key && isImageKey(key) && v.startsWith(IMAGE_PREFIX)) paths.add(v);
    } else if (Array.isArray(v)) v.forEach((x) => walk(x));
    else if (v && typeof v === "object") Object.entries(v).forEach(([k, x]) => walk(x, k));
  };
  walk(raw);
  return paths;
}

/**
 * Fields that carry images: the `src` of the image and its smaller
 * versions, and the page's and the site's `ogImage`. When every string
 * starting with "/images/" counted as an image, a link like
 * "/images/brosur.pdf" was turned into a data URI too.
 */
export function isImageKey(key: string): boolean {
  return key === "src" || key === "ogImage";
}

/** File extension -> mime. The reverse of lib/export-core.mjs · EXTENSIONS. */
const MIME: Record<string, string> = {
  webp: "image/webp",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  avif: "image/avif",
  svg: "image/svg+xml",
};

export function mimeFromExtension(path: string): string | null {
  const m = /\.([a-z0-9]+)$/i.exec(path);
  return m ? (MIME[m[1].toLowerCase()] ?? null) : null;
}

/**
 * The site's file in the downloaded zip. content/site.json since the
 * multi-page version; content/page.json in zips downloaded earlier. Both
 * open.
 */
export const CONTENT_FILES = ["content/site.json", "content/page.json"] as const;

/**
 * The project root and the content file inside the zip.
 *
 * In the downloaded zip the content file is right at the root. But if the
 * user unpacked the zip and compressed the folder again, everything sits
 * under a folder like "kepenk/". The shortest match wins; a copy inside
 * node_modules must not take over the project. If both are at the same
 * root, the newer one (site.json) is read.
 */
export function projectRoot(paths: string[]): { root: string; file: string } | null {
  const candidates = paths
    .flatMap((y) =>
      CONTENT_FILES.filter((d) => y === d || y.endsWith(`/${d}`)).map((d) => ({
        root: y.slice(0, -d.length),
        file: d as string,
        order: CONTENT_FILES.indexOf(d),
      })),
    )
    .filter((a) => !a.root.split("/").includes("node_modules"))
    .sort((a, b) => a.root.length - b.root.length || a.order - b.order);
  if (!candidates.length) return null;
  return { root: candidates[0].root, file: candidates[0].file };
}

export type RestoreResult = {
  site: Site;
  /** The number of images found and embedded back. */
  embeddedCount: number;
  /** Image paths in the content whose files were not given. */
  missing: string[];
};

export class RestoreError extends Error {
  constructor(
    readonly key:
      | "importNoPage"
      | "importBadJson"
      | "importSchema"
      | "importUnknownBlocks"
      | "importTooLarge"
      | "importNewer",
    readonly detail?: string,
  ) {
    super(detail ? `${key}: ${detail}` : key);
  }
}

/** Turns a zod error into a readable line — the first four problems are enough. */
function issues(err: { issues: { path: PropertyKey[]; message: string }[] }): string {
  return err.issues
    .slice(0, 4)
    .map(issueLine)
    .join(" · ");
}

/**
 * Raw JSON -> a validated site.
 *
 * Passing the schema is not enough: the schema knows the `type` field only
 * as a string. A type this studio does not have (renamed, hand-written or
 * from another version) is kept as it is and shown as a box on the canvas
 * (foreignTypes). Only a name that cannot safely be used as a key is
 * rejected, by name.
 */
export function validateSite(raw: unknown, knownTypes: Iterable<string>): Site {
  const result = SiteSchema.safeParse(raw);
  if (!result.success) {
    throw new RestoreError("importSchema", issues(result.error));
  }
  checkUnknownTypes(result.data, knownTypes);
  return result.data;
}

/** The block types on the site that are neither built in nor the site's own. */
export function foreignTypes(site: Site, knownTypes: Iterable<string>): string[] {
  // The site's custom blocks are known types too (lib/custom-block-core.mjs).
  const known = new Set([...knownTypes, ...(site.custom ?? []).map((b) => b.name)]);
  return [...new Set(allNodes(site).map((n) => n.type))].filter((t) => !known.has(t)).sort();
}

function checkUnknownTypes(site: Site, knownTypes: Iterable<string>): void {
  const unusable = foreignTypes(site, knownTypes).filter((t) => !isForeignTypeName(t));
  if (unusable.length) {
    throw new RestoreError("importUnknownBlocks", unusable.join(", "));
  }
}

/**
 * The validation used when loading back from a file: a file that does not
 * pass the schema is first tried for repair (lib/site-repair.ts).
 *
 * The recovery file downloaded from the broken-record strip also hit the
 * same schema and could not be loaded back; the user did not know what to
 * do. Now a broken field goes back to its default or is removed, and every
 * repair made is listed. A file that cannot be repaired is rejected with
 * the schema error as before. An unknown block type is left as it is: that
 * block may come from another Kiln.
 */
export function validateAndRepairSite(
  raw: unknown,
  knownTypes: Iterable<string>,
): { site: Site; repairs: Repair[] } {
  const types = [...knownTypes];
  // Said plainly, before the schema's "version: expected 2" and before any repair.
  if (isNewerSite(raw)) throw new RestoreError("importNewer");
  try {
    return { site: validateSite(raw, types), repairs: [] };
  } catch (err) {
    if (!(err instanceof RestoreError) || err.key !== "importSchema") throw err;
    const repairedSite = repairSite(raw);
    if (!repairedSite) throw err;
    checkUnknownTypes(repairedSite.site, types);
    return repairedSite;
  }
}

/**
 * Turns "/images/…" paths into data URIs with the given files.
 *
 * The site object IS NOT CHANGED, a copy is returned. The key of `files`
 * is the path itself as on the site ("/images/gorsel-1a2b.webp"), the value
 * base64 content.
 */
export function embedImages(
  site: Site,
  files: Map<string, string>,
): RestoreResult {
  const clone: Site = JSON.parse(JSON.stringify(site));
  let embeddedCount = 0;
  const missing = new Set<string>();

  const walk = (value: unknown) => {
    if (Array.isArray(value)) return value.forEach(walk);
    if (!value || typeof value !== "object") return;
    const obj = value as Record<string, unknown>;
    for (const [key, v] of Object.entries(obj)) {
      if (typeof v === "string" && isImageKey(key) && v.startsWith(IMAGE_PREFIX)) {
        const b64 = files.get(v);
        const mime = mimeFromExtension(v);
        if (b64 !== undefined && mime) {
          obj[key] = `data:${mime};base64,${b64}`;
          embeddedCount += 1;
        } else {
          missing.add(v);
        }
      } else {
        walk(v);
      }
    }
  };

  allNodes(clone).forEach((n) => walk(n.props));
  walk(clone.meta);
  // The page's own share image; the rest of the page (nodes) is above.
  clone.pages.forEach((p) => {
    const container = { ogImage: p.ogImage };
    walk(container);
    if (container.ogImage !== undefined) p.ogImage = container.ogImage;
  });
  // Collection entries carry images too (an image field, written to
  // public/images/ like a block's). Only image fields are looked at: a
  // field's key is the user's own, and a text field named "src" holds text.
  clone.collections?.forEach((c) => {
    const images = c.fields.filter((f) => f.type === "image").map((f) => f.key);
    c.entries?.forEach((e) => images.forEach((key) => walk(e.data[key])));
  });

  return { site: clone, embeddedCount, missing: [...missing].sort() };
}

/**
 * Gives the loaded-back site an id.
 *
 * If a site with the same id is saved, it gets a new id. Otherwise,
 * loading an old zip would silently write over the version of the same
 * site edited since then.
 */
export function assignIds(site: Site, savedIds: Iterable<string>, newId: () => string): Site {
  return new Set(savedIds).has(site.id) ? { ...site, id: newId() } : site;
}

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
} from "./import-core";
import type { Repair } from "./site-repair";
import { customBlocksFromFiles } from "./custom-block-core.mjs";
import { listSites } from "./storage";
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

/** JSZip's unpacked size (an internal field; unknown if missing). */
function uncompressedSize(file: JSZip.JSZipObject): number | undefined {
  const size = (file as unknown as { _data?: { uncompressedSize?: unknown } })._data?.uncompressedSize;
  return typeof size === "number" ? size : undefined;
}

async function fromZip(file: File): Promise<{ raw: unknown; images: Map<string, string> }> {
  if (file.size > ZIP_LIMIT.size) throw new RestoreError("importTooLarge");
  const zip = await JSZip.loadAsync(file);
  const paths = Object.keys(zip.files).filter((y) => !zip.files[y].dir);
  if (paths.length > ZIP_LIMIT.file) throw new RestoreError("importTooLarge");
  const found = projectRoot(paths);
  if (found === null) throw new RestoreError("importNoPage");
  const { root, file: pageFile } = found;

  const raw = parseJson(await zip.file(`${root}${pageFile}`)!.async("string"));

  // Only public/images/ — the images the export carried from the studio.
  // Other paths like public/demo also exist in the studio's own public/
  // folder. Only the images used on the site are unpacked; the total unpacked
  // size is limited.
  const required = usedImages(raw);
  const images = new Map<string, string>();
  const prefix = `${root}public${IMAGE_PREFIX}`;
  let total = 0;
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
  const customFiles = [];
  for (const path of paths) {
    if (!path.startsWith(`${root}blocks/Custom/`) || !path.endsWith(".tsx")) continue;
    customFiles.push({ path: path.slice(root.length), text: await zip.file(path)!.async("string") });
  }
  const custom = customBlocksFromFiles(customFiles);
  if (custom.length && raw && typeof raw === "object") {
    (raw as { custom?: unknown }).custom = custom;
  }
  return { raw, images };
}

export type SiteFromFile = RestoreResult & {
  /** Was the file a zip (could the images be embedded back)? */
  zip: boolean;
  /** A record with the same id existed; the site was opened as a copy. */
  clone: boolean;
  /** Repairs made on a file that did not pass the schema; empty for a sound file. */
  repairs: Repair[];
};

export async function siteFromFile(file: File): Promise<SiteFromFile> {
  const zip = await isZip(file);
  const { raw, images } = zip
    ? await fromZip(file)
    : { raw: parseJson(await file.text()), images: new Map<string, string>() };

  const { site: validated, repairs } = validateAndRepairSite(raw, Object.keys(blocks));
  const result = embedImages(validated, images);
  const site = assignIds(
    result.site,
    listSites().map((s) => s.id),
    newId,
  );
  return { ...result, site, zip, clone: site.id !== result.site.id, repairs };
}

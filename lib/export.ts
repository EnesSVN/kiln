import JSZip from "jszip";
import * as bundle from "@/generated/files";
import { buildProjectFiles, buildZip, setAsideBlocks, slugify } from "./export-core.mjs";

/** The downloaded project's kind: Next.js (default) or Astro. */
export type ProjectType = "next" | "astro";
import type { Site } from "./types";

/**
 * Produces the zip in the browser. No back end.
 *
 * The real work is in lib/export-core.mjs; scripts/verify-export.mjs runs
 * the same code, so the zip verified in CI and the zip the user downloads
 * come out of the same path.
 *
 * THE BUNDLE IS PASSED WHOLE (`import * as bundle`).
 *
 * An object used to be built by hand here:
 *   const bundle = { FILES, BLOCK_FILES, RESP_USAGE, DEPS, SCALE };
 * PUBLIC_ASSETS and BLOCK_DEPS were not in the list, and export-core
 * assumed `{}` for both. Result: every project downloaded from the browser
 * lacked the default images (public/demo/*), and projects using Carousel
 * did not build because the embla dependency was never written to
 * package.json. verify:export could not see it because it imports the
 * bundle whole — so the path CI verified and the user's path parted
 * exactly here. The namespace import removes that split at the root;
 * verify also has an assert (see the "browser path" step).
 */
export function exportSite(site: Site, target: ProjectType = "next"): Promise<Blob> {
  return buildZip(site, bundle, JSZip, { target }).generateAsync({ type: "blob" });
}

/**
 * The same project as the zip, as separate files: text files by path and
 * binary assets as base64. Sending to GitHub uses this; it goes through the
 * same buildProjectFiles as the zip, so both carry identical files.
 */
export function exportFiles(
  site: Site,
  target: ProjectType = "next",
): { files: Record<string, string>; assets: Record<string, string> } {
  return buildProjectFiles(site, bundle, { target });
}

/** Make an Astro project recognisable by its name: both kinds can be downloaded side by side. */
export function exportFileName(site: Site, target: ProjectType = "next"): string {
  return `${slugify(site.meta.title)}${target === "astro" ? "-astro" : ""}.zip`;
}

/** The blocks the download carries without showing them on the site. */
export function setAsideIn(site: Site): { unknown: string[]; custom: string[] } {
  return setAsideBlocks(site, Object.keys(bundle.BLOCK_FILES));
}

/**
 * Which files of a downloaded project do not come back into the editor.
 *
 * Belongs to the studio, does NOT go into the export. Loading a zip reads
 * only the content file, the images the site uses and blocks/Custom. A
 * file added or changed by hand would be lost without a word on the next
 * download, so the zip is compared with what the editor would write for the
 * loaded site. The comparison itself is the return report
 * (lib/return-report.mjs); this is its view for the import notice.
 */
import { isIgnored, returnReport } from "./return-report.mjs";

/**
 * added: files the editor does not write at all (the user's own).
 * changed: files it writes, but differently. That is a hand edit, or the
 * editor has changed since the zip was downloaded; it cannot tell which.
 */
export type LeftBehind = { added: string[]; changed: string[] };

export async function filesLeftBehind({
  paths,
  restored,
  written,
  read,
}: {
  /** File paths in the zip, relative to the project root. */
  paths: string[];
  /** Paths whose content was loaded into the editor. */
  restored: ReadonlySet<string>;
  /** What the editor writes for this site: text files and the names of binary ones. */
  written: { files: Record<string, string>; assets: Record<string, string> };
  read: (path: string) => Promise<string>;
}): Promise<LeftBehind> {
  const project: Record<string, string> = {};
  // Binary files the editor writes are not read back: they come from the
  // content, like the images it took in.
  const taken = new Set(restored);
  for (const path of paths) {
    if (isIgnored(path)) continue;
    if (Object.hasOwn(written.assets, path)) taken.add(path);
    // Only a file the editor writes itself is compared by content; any other
    // file is the user's by its path alone, so a zip with many files of its
    // own (a build folder, photos) is not read into memory.
    const compared = Object.hasOwn(written.files, path) && !taken.has(path);
    project[path] = compared ? await read(path) : "";
  }
  const { entries } = returnReport(project, written, { read: taken });
  const of = (status: string) => entries.filter((e) => e.status === status).map((e) => e.path);
  return { added: of("user"), changed: of("changed") };
}

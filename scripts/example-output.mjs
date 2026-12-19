/**
 * The question asked before build-example.mjs deletes its output folder.
 *
 * The script deletes the output folder and produces it from scratch on
 * every run. Whatever `--out` was given used to be deleted: `--out .` took
 * the whole repo, `--out ..` its parent folder. Now:
 *   - the disk root, the repo root and folders containing the repo are
 *     never deleted;
 *   - an empty or missing folder is fine;
 *   - a non-empty folder is deleted only if it is this script's previous
 *     output (the MARKER file exists) or is under the repo's dist/.
 *
 * It only decides and deletes nothing; it lives in a separate file so the
 * test can check it without touching the file system.
 *
 * BELONGS TO THE STUDIO, runs in Node.
 */
import { existsSync, readdirSync } from "node:fs";
import { isAbsolute, join, parse, relative, resolve } from "node:path";

/** The marker file that shows the script's previous output. */
export const MARKUP_CHARS = ".kiln-example";

/** Is `inner` the `root` itself or under it? */
function isWithin(target, root) {
  const r = relative(root, target);
  return r === "" || (!r.startsWith("..") && !isAbsolute(r));
}

/**
 * Null if it is safe to delete, otherwise the reason (shown to the user).
 * @param {string} folder the folder to delete
 * @param {string} root the repo root
 */
export function deleteBlocker(folder, root) {
  const k = resolve(folder);
  const r = resolve(root);
  if (k === parse(k).root) return "the disk root";
  if (isWithin(r, k)) return "the repo root or a folder containing the repo";
  if (!existsSync(k)) return null;
  if (readdirSync(k).length === 0) return null;
  if (existsSync(join(k, MARKUP_CHARS))) return null;
  const dist = join(r, "dist");
  if (k !== dist && isWithin(k, dist)) return null;
  return "the folder is not empty and is not this script's output";
}

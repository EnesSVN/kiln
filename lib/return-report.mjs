/**
 * The return report: what happens to each file of a project that comes
 * back into the studio as a zip.
 *
 * The studio reads only the content (content/site.json, the images it uses
 * and the custom blocks). Everything else in the project is compared with
 * what this version of the studio would write for the same content, file
 * by file, without writing anything:
 *
 * - read: the studio took it in (the content, a used image, a custom block)
 * - same: byte for byte what the next download writes
 * - format: the same apart from line endings or trailing spaces
 * - changed: different from what the next download writes; a download
 *   unpacked over the folder would replace it
 * - user: a file the studio does not write at all (an endpoint, a page, a
 *   lockfile); a download never contains it
 * - missing: the studio writes it but the project does not have it (it was
 *   deleted, or this version of the studio adds it)
 *
 * The report never says who changed a file: without a memory of the last
 * download it cannot know. A file that was never touched can show as
 * "changed" when the studio itself has changed since. Keeping changes is
 * git's job (the downloaded README explains the export branch); the report
 * only says which files need that care.
 *
 * Plain JS, no imports: the studio and the Node tests use the same file.
 * BELONGS TO THE STUDIO, does not go into the export.
 */

/** Build output, dependencies and editor folders: not part of the project. */
const IGNORED = [
  /(^|\/)node_modules\//,
  /^\.git\//,
  /^\.next\//,
  /^\.astro\//,
  /^\.vercel\//,
  /^\.netlify\//,
  /^dist\//,
  /^out\//,
  /^build\//,
  /(^|\/)\.DS_Store$/,
  /(^|\/)Thumbs\.db$/,
  /\.tsbuildinfo$/,
  /^next-env\.d\.ts$/,
];

export const SAFE = ["read", "same", "format"];
export const NEEDS_CARE = ["changed", "user", "missing"];

/** Who writes a path: the content, a block, a custom block, the generator or nobody but the user. */
export function owner(path, expected) {
  if (path === "content/site.json" || path === "content/page.json") return "content";
  if (path.startsWith("blocks/Custom/")) return "custom";
  if (path.startsWith("blocks/") && path !== "blocks/index.ts") return "block";
  if (path in expected.files || path in expected.assets) return "generated";
  return "user";
}

export function isIgnored(path) {
  return IGNORED.some((re) => re.test(path));
}

/** Line endings, trailing spaces and the final newline do not count as a change. */
export function normalizeText(text) {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/, ""))
    .join("\n")
    .replace(/\n*$/, "\n");
}

const toBase64 = (bytes) => {
  if (typeof Buffer !== "undefined") return Buffer.from(bytes).toString("base64");
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

/**
 * @param {Record<string, string | Uint8Array>} project the project's files, paths relative to its root;
 *   text files as strings, others as bytes
 * @param {{ files: Record<string, string>, assets: Record<string, string> }} expected
 *   what buildProjectFiles writes for the imported content (assets in base64)
 * @param {{ read?: Iterable<string> }} [options] paths the import took in
 * @returns {{ entries: { path: string, status: string, owner: string }[], counts: Record<string, number> }}
 */
export function returnReport(project, expected, options = {}) {
  const read = new Set(options.read ?? []);
  const entries = [];
  for (const [path, content] of Object.entries(project)) {
    if (isIgnored(path)) continue;
    const who = owner(path, expected);
    let status;
    if (read.has(path) || path === "content/site.json" || path === "content/page.json") status = "read";
    else if (path in expected.files) {
      const want = expected.files[path];
      const have = typeof content === "string" ? content : new TextDecoder().decode(content);
      status = have === want ? "same" : normalizeText(have) === normalizeText(want) ? "format" : "changed";
    } else if (path in expected.assets) {
      const have = typeof content === "string" ? toBase64(new TextEncoder().encode(content)) : toBase64(content);
      status = have === expected.assets[path] ? "same" : "changed";
    } else status = "user";
    entries.push({ path, status, owner: who });
  }
  for (const path of [...Object.keys(expected.files), ...Object.keys(expected.assets)]) {
    if (!(path in project)) entries.push({ path, status: "missing", owner: owner(path, expected) });
  }
  entries.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const counts = Object.fromEntries([...SAFE, ...NEEDS_CARE].map((s) => [s, 0]));
  for (const e of entries) counts[e.status]++;
  return { entries, counts };
}

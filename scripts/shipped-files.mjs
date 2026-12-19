/**
 * Works out from the source which lib files go into the downloaded project.
 *
 * The list used to be kept by hand in two places (scripts/bundle.mjs and
 * lib/export-core.mjs). When a new shared file was written into one and not
 * the other, the zip was produced fine but the unpacked repo did not
 * build. Now the single source is the imports themselves: the `@/lib/...`
 * imports of the blocks and templates are followed, and from there the
 * `./...` imports inside lib. A lib file no block or template imports does
 * not go.
 *
 * The list is worked out once for all blocks, not per site: block files go
 * into the zip only when the site uses them, but the lib list is the same
 * in every zip. A lib file used by a block the site does not have goes too
 * (e.g. lib/rich-text.ts on a site without posts). Harmless: it compiles,
 * and since no page loads it, it does not reach the browser either.
 *
 * BELONGS TO THE STUDIO, runs in Node. Used by: scripts/bundle.mjs (writes
 * the result to generated/files.mjs as SHIPPED_LIB), scripts/i18n-check.mjs.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const EXTENSIONS = ["", ".ts", ".tsx", ".mjs", ".js"];

/** Packages always in the output's package.json. */
const ALWAYS = ["react", "react-dom", "next"];

const posix = (p) => p.split(sep).join("/");

function walk(directory, acc = []) {
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) walk(path, acc);
    else acc.push(path);
  }
  return acc;
}

/** Drop comments — so example imports in comments are not counted. */
function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

/**
 * `from "x"` and side-effect `import "x"` specifiers. Single quotes count
 * too: a file that writes `from './x'` must not reach the output with a
 * dependency missing.
 */
export function specifiers(src) {
  const re = /(?:from\s+|import\s+)(["'])([^"']+)\1/g;
  const out = [];
  let m;
  while ((m = re.exec(stripComments(src))) !== null) out.push(m[2]);
  return out;
}

/** "lib/anim" → "lib/anim.ts" (diskte hangisi varsa). */
function resolvePath(root, bare) {
  for (const u of EXTENSIONS) {
    const candidate = bare + u;
    const full = join(root, candidate);
    if (existsSync(full) && statSync(full).isFile()) return posix(candidate);
  }
  return null;
}

/** The Astro templates' folder. The Next templates are the rest of template/. */
export const ASTRO_TEMPLATE = "template/astro";

/**
 * The lib files that go into the output, sorted.
 *
 * If a lib file relies on a package not in the output (like zod) or on a
 * studio path (@/generated, @/puck), it BLOWS UP: that file would not
 * compile in the output, and only the person unpacking the zip would
 * notice.
 *
 * The two output kinds have separate lists: the Next templates use
 * lib/render.tsx, the Astro templates lay out the blocks themselves. A file
 * one kind does not use must not go into that kind's zip.
 *
 * @param {string} [root] repo root (for tests)
 * @param {"next" | "astro"} [target] output kind
 * @returns {string[]}
 */
export function shippedLib(root = ROOT, target = "next") {
  const templates = walk(join(root, "template"))
    .map((f) => posix(relative(root, f)))
    .filter((f) => f.startsWith(`${ASTRO_TEMPLATE}/`) === (target === "astro"));
  const seeds = [...walk(join(root, "blocks")).map((f) => posix(relative(root, f))), ...templates];

  const found = new Set();
  const queue = [];
  const add = (path, from) => {
    const file = resolvePath(root, path);
    if (!file) {
      throw new Error(`[shipped] ${from} "${path}" dosyasını import ediyor ama dosya yok`);
    }
    if (!found.has(file)) {
      found.add(file);
      queue.push(file);
    }
  };

  for (const f of seeds) {
    for (const b of specifiers(readFileSync(join(root, f), "utf8"))) {
      if (b.startsWith("@/lib/")) add(b.slice(2), f);
    }
  }

  while (queue.length) {
    const f = queue.shift();
    for (const b of specifiers(readFileSync(join(root, f), "utf8"))) {
      if (b.startsWith("./") || b.startsWith("../")) {
        const target = posix(join(dirname(f), b));
        if (!target.startsWith("lib/")) {
          throw new Error(`[shipped] ${f} lib dışına göreli import ediyor: ${b}`);
        }
        add(target, f);
      } else if (b.startsWith("@/lib/")) {
        add(b.slice(2), f);
      } else if (b === "@/blocks" || b.startsWith("@/blocks/") || b === "@/content/site.json") {
        // Blocks and content are already in the output.
      } else if (b.startsWith("@/")) {
        throw new Error(`[shipped] ${f} studio'ya ait bir yolu import ediyor: ${b} — çıktıda derlenmez`);
      } else if (!b.startsWith("node:")) {
        const pkg = b.startsWith("@") ? b.split("/").slice(0, 2).join("/") : b.split("/")[0];
        // The Astro output has no next package: a lib file relying on next would not compile there.
        if (!ALWAYS.includes(pkg) || (target === "astro" && pkg === "next")) {
          throw new Error(
            `[shipped] ${f} "${pkg}" paketini import ediyor ama paket çıktıya gitmiyor. ` +
              "Paylaşılan lib dosyaları yalnızca react/next kullanabilir.",
          );
        }
      }
    }
  }

  return [...found].sort();
}

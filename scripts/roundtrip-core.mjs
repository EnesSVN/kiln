/**
 * The round trip a project makes between the studio and its owner's hands,
 * run for real with git and the README's own commands:
 *
 *   download → git (README "once" commands) → hand edits on the main branch
 *   (a block changed, a file added, a generated file deleted, the content
 *   edited) → the project zipped and imported → return report → the content
 *   changed again in the studio → second download → README "each time"
 *   commands → merge
 *
 * Nothing the owner wrote may be lost, the studio's new content must arrive,
 * and content/site.json must still pass `npm run check`. Used by the unit
 * test (tests/roundtrip.test.mjs) and by scripts/verify-roundtrip.mjs,
 * which also installs and builds the merged project.
 *
 * BELONGS TO THE STUDIO. Needs git and unzip on the PATH.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import JSZip from "jszip";
import { buildProjectFiles, buildZip } from "../lib/export-core.mjs";
import { contentFile, joinContent, postsFolder } from "../lib/collections-core.mjs";
import { customBlocksFromFiles } from "../lib/custom-block-core.mjs";
import { returnReport } from "../lib/return-report.mjs";

/** A 1x1 PNG: an uploaded image, so the trip carries a file under public/images. */
export const UPLOADED_IMAGE =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYPj/HwADAgH/eL9GtQAAAABJRU5ErkJggg==";

/** git that reads no global or system config: the temporary repos stay the same on every machine. */
export function gitEnv(home) {
  return {
    ...process.env,
    HOME: home,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: join(home, ".gitconfig"),
    GIT_AUTHOR_NAME: "Site Owner",
    GIT_AUTHOR_EMAIL: "owner@example.com",
    GIT_COMMITTER_NAME: "Site Owner",
    GIT_COMMITTER_EMAIL: "owner@example.com",
  };
}

/** The bash blocks of the README's update section: [once, each time]. */
export function readmeRecipe(readme) {
  const start = readme.search(/^## (Updating from a new download|Yeni bir indirmeyle güncellemek)$/m);
  if (start === -1) throw new Error("the README has no update section");
  const section = readme.slice(start, readme.indexOf("\n## ", start + 3));
  const blocks = [...section.matchAll(/```bash\n([\s\S]*?)```/g)].map((m) => m[1]);
  if (blocks.length !== 2) throw new Error(`expected 2 command blocks in the update section, found ${blocks.length}`);
  return blocks;
}

function writeTree(dir, { files, assets }) {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  for (const [path, base64] of Object.entries(assets)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), Buffer.from(base64, "base64"));
  }
}

function listFiles(dir, base = dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (name === ".git") return [];
    return statSync(full).isDirectory() ? listFiles(full, base) : [relative(base, full).split("\\").join("/")];
  });
}

function bash(script, cwd, env) {
  const r = spawnSync("bash", ["-e", "-c", script], { cwd, env, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`command failed:\n${script}\n${r.stdout}${r.stderr}`);
  return r.stdout;
}

/**
 * The studio's import of a project zip, without the browser: the same
 * steps lib/import-site.ts takes (content, used images, custom blocks),
 * validated with lib/import-core.
 */
async function importZip(zipBytes, importCore, blockTypes) {
  const zip = await JSZip.loadAsync(zipBytes);
  const paths = Object.keys(zip.files).filter((p) => !zip.files[p].dir);
  const { root, file } = importCore.projectRoot(paths);
  const parsed = JSON.parse(await zip.file(`${root}${file}`).async("string"));
  const entryFiles = [];
  for (const path of paths) {
    const rel = path.slice(root.length);
    if (path.startsWith(root) && contentFile(rel, parsed).read) entryFiles.push({ path: rel, text: await zip.file(path).async("string") });
  }
  const joined = joinContent(parsed, entryFiles);
  const raw = joined.raw;
  const images = new Map();
  for (const image of importCore.usedImages(raw)) {
    const entry = zip.file(`${root}public${image}`);
    if (entry) images.set(image, await entry.async("base64"));
  }
  const customFiles = [];
  for (const path of paths) {
    if (path.startsWith(`${root}blocks/Custom/`) && path.endsWith(".tsx")) {
      customFiles.push({ path: path.slice(root.length), text: await zip.file(path).async("string") });
    }
  }
  const custom = customBlocksFromFiles(customFiles);
  if (custom.length) raw.custom = custom;
  const { site } = importCore.validateAndRepairSite(raw, blockTypes);
  const project = {};
  for (const path of paths) {
    const rel = path.slice(root.length);
    const bytes = await zip.file(path).async("uint8array");
    project[rel] = /\.(png|jpe?g|webp|gif|avif|ico|woff2?)$/i.test(rel) ? bytes : new TextDecoder().decode(bytes);
  }
  return {
    site: importCore.embedImages(site, images).site,
    project,
    read: [...images.keys()]
      .map((p) => `public${p}`)
      .concat(customFiles.map((f) => f.path))
      .concat(entryFiles.map((f) => f.path).filter((p) => !joined.broken.some((b) => b.path === p))),
  };
}

/**
 * @param {object} site the starting site (an example)
 * @param {object} bundle generated/files.mjs
 * @param {object} importCore the compiled lib/import-core
 * @param {{ target?: "next" | "astro" }} [options]
 */
export async function runRoundTrip(site, bundle, importCore, options = {}) {
  const target = options.target ?? "next";
  const work = mkdtempSync(join(tmpdir(), "roundtrip-"));
  const app = join(work, "site");
  const env = gitEnv(work);
  writeFileSync(join(work, ".gitconfig"), "[init]\n\tdefaultBranch = main\n[commit]\n\tgpgsign = false\n");

  // The site gets an uploaded image so public/images travels too.
  const start = JSON.parse(JSON.stringify(site));
  const withImage = start.pages
    .flatMap((p) => p.nodes)
    .find((n) => n.props?.image && typeof n.props.image === "object");
  if (withImage) withImage.props.image = { ...withImage.props.image, src: UPLOADED_IMAGE, alt: "Uploaded photo" };

  // 1. First download, and the README's "once" commands.
  const first = buildProjectFiles(start, bundle, { target });
  mkdirSync(app);
  writeTree(app, first);
  const [once, eachTime] = readmeRecipe(first.files["README.md"]);
  bash(once, app, env);

  // 2. The owner's hand edits, committed on the main branch.
  const blockPath = Object.keys(first.files).find((p) => /^blocks\/(?!index|Custom)[^/]+\/[^/]+\.tsx$/.test(p));
  const blockEdit = `${first.files[blockPath]}\n// Owner's note: keep this block.\n`;
  writeFileSync(join(app, blockPath), blockEdit);
  const routePath = target === "astro" ? "src/pages/api/hello.ts" : "app/api/hello/route.ts";
  const route = 'export function GET() {\n  return new Response("hello");\n}\n';
  mkdirSync(dirname(join(app, routePath)), { recursive: true });
  writeFileSync(join(app, routePath), route);
  const deleted = ".env.example";
  execFileSync("git", ["rm", "-q", deleted], { cwd: app, env });
  const content = JSON.parse(readFileSync(join(app, "content/site.json"), "utf8"));
  const handTitle = "Edited by hand";
  const handNode = content.pages[0].nodes.find((n) => typeof n.props?.title === "string");
  handNode.props.title = handTitle;
  writeFileSync(join(app, "content/site.json"), JSON.stringify(content, null, 2) + "\n");
  // A collection entry added by hand, when the site has a collection.
  const collection = start.collections?.[0];
  const entryPath = collection ? `content/collections/${collection.name}/added-by-hand.json` : null;
  const entryText = collection ? `${JSON.stringify({ [collection.fields[0].key]: "Added by hand" }, null, 2)}\n` : null;
  if (entryPath) writeFileSync(join(app, entryPath), entryText);
  // A blog post added by hand, when the site has a blog: a copy of a post
  // with a title and blocks of its own.
  const postsName = postsFolder(content);
  const postSource = postsName
    ? listFiles(app).find((p) => p.startsWith(`content/collections/${postsName}/`) && p.split("/").length === 4)
    : null;
  const postPath = postSource ? `content/collections/${postsName}/added-by-hand.json` : null;
  const postTitle = "Post added by hand";
  let postText = null;
  if (postPath) {
    const page = JSON.parse(readFileSync(join(app, postSource), "utf8"));
    page.title = postTitle;
    page.post = { date: "2026-01-02" };
    page.nodes = page.nodes.map((n) => (["PostHeader", "Article"].includes(n.type) ? { ...n, id: `${n.id}-hand` } : n));
    postText = `${JSON.stringify(page, null, 2)}\n`;
    writeFileSync(join(app, postPath), postText);
  }
  bash('git add -A && git commit -qm "Owner edits"', app, env);

  // 3. The project, zipped as it is, comes back into the studio.
  const zip = new JSZip();
  for (const path of listFiles(app)) zip.file(path, readFileSync(join(app, path)));
  const imported = await importZip(
    await zip.generateAsync({ type: "uint8array" }),
    importCore,
    Object.keys(bundle.BLOCK_FILES),
  );
  const report = returnReport(imported.project, buildProjectFiles(imported.site, bundle, { target }), {
    read: imported.read,
  });

  // 4. The content is changed in the studio and the project downloaded again.
  const studioTitle = "Changed in the studio";
  const edited = JSON.parse(JSON.stringify(imported.site));
  const otherPage = edited.pages.find((p, i) => i > 0) ?? edited.pages[0];
  if (otherPage === edited.pages[0]) edited.meta.description = studioTitle;
  else otherPage.title = studioTitle;
  const zipPath = join(work, "new-download.zip");
  writeFileSync(zipPath, await buildZip(edited, bundle, JSZip, { target }).generateAsync({ type: "uint8array" }));
  bash(eachTime.replace("/path/to/new-download.zip", zipPath), app, env);

  const merged = JSON.parse(readFileSync(join(app, "content/site.json"), "utf8"));
  const check = spawnSync(process.execPath, ["scripts/check.mjs"], { cwd: app, encoding: "utf8" });
  return {
    work,
    app,
    report,
    blockPath,
    blockKept: readFileSync(join(app, blockPath), "utf8") === blockEdit,
    routePath,
    routeKept: existsSync(join(app, routePath)) && readFileSync(join(app, routePath), "utf8") === route,
    deleted,
    deletionKept: !existsSync(join(app, deleted)),
    handEditKept: merged.pages[0].nodes.find((n) => n.id === handNode.id)?.props.title === handTitle,
    studioChangeArrived:
      otherPage === edited.pages[0] ? merged.meta.description === studioTitle : merged.pages.some((p) => p.title === studioTitle),
    /** null when the site has no block with an image to replace. */
    /** null when the site has no collection. */
    entryPath,
    entryKept: entryPath ? existsSync(join(app, entryPath)) && readFileSync(join(app, entryPath), "utf8") === entryText : null,
    entryImported: entryPath ? !!imported.site.collections?.[0]?.entries?.some((e) => e.slug === "added-by-hand") : null,
    /** null when the site has no blog. */
    postPath,
    postKept: postPath ? existsSync(join(app, postPath)) && readFileSync(join(app, postPath), "utf8") === postText : null,
    postImported: postPath
      ? imported.site.pages.some((p) => p.slug === "added-by-hand" && p.title === postTitle && p.post?.date === "2026-01-02")
      : null,
    imageKept: withImage ? listFiles(app).some((p) => p.startsWith("public/images/")) : null,
    check: { code: check.status, out: check.stdout + check.stderr },
    log: bash("git log --oneline --merges", app, env),
    status: bash("git status --porcelain", app, env),
  };
}

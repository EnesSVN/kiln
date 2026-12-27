import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import * as bundle from "../generated/files.mjs";
import {
  contentFile,
  joinContent,
  joinPosts,
  postsCollectionName,
  postsLast,
  splitPosts,
} from "../lib/collections-core.mjs";
import { buildProjectFiles } from "../lib/export-core.mjs";

/**
 * The blog as a collection. In the studio a post is a page; in the
 * downloaded project each post is a file of its own in the blog's
 * collection (content/collections/blog/<slug>.json) and site.json lists
 * the collection with the kind "posts". The real claims:
 *
 * - nothing is lost on the way out and back: a site's pages come back
 *   exactly as they were, posts and translations included;
 * - every older record and download opens with its posts: version 2 and 3
 *   records, a 2.0 download with the posts in site.json, a new download;
 * - the addresses stay: a post is built at /<slug>, and the project's own
 *   check reads the files.
 */
const { parseSite } = await import("../.test-build/lib/schema.js");
const core = await import("../.test-build/lib/import-core.js");
const BLOCKS = Object.keys(bundle.BLOCK_FILES);
const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const copy = (value) => JSON.parse(JSON.stringify(value));
/** An import reads entries in file order (joinCollections): compare them that way. */
const byFile = (collections) =>
  collections?.map((c) => ({ ...c, entries: [...(c.entries ?? [])].sort((a, b) => (a.slug < b.slug ? -1 : 1)) }));

/** The files of a download, and the site the studio would open from them. */
function download(site, target = "next") {
  const { files } = buildProjectFiles(site, bundle, { target });
  return files;
}

function importFiles(files) {
  const raw = JSON.parse(files["content/site.json"]);
  const content = Object.entries(files)
    .filter(([path]) => contentFile(path, raw).read)
    .map(([path, text]) => ({ path, text }));
  const joined = joinContent(raw, content);
  return { joined, site: core.validateAndRepairSite(joined.raw, BLOCKS).site };
}

for (const [name, path] of [
  ["a Turkish site with a blog", "../data/demos/mimarlik.json"],
  ["a bilingual site with a translated post", "./fixtures/bilingual.json"],
]) {
  test(`a download keeps every post and comes back the same: ${name}`, () => {
    const site = parseSite(read(path));
    const files = download(site);
    const content = JSON.parse(files["content/site.json"]);
    assert.ok(content.pages.every((p) => !p.post), "a post was left in content/site.json");
    const postFiles = Object.keys(files).filter((p) => p.startsWith("content/collections/blog/"));
    assert.equal(postFiles.length, site.pages.filter((p) => p.post).length);

    const { joined, site: back } = importFiles(files);
    assert.deepEqual(joined.broken, []);
    assert.deepEqual(joined.renamed, []);
    assert.deepEqual(back.pages, postsLast(site).pages);
    assert.deepEqual(back.collections, byFile(site.collections));
    // Downloaded again, the project is the same, byte for byte.
    assert.deepEqual(download(back), files);
  });
}

test("a post of the second language is a file one folder down, with its translation link", () => {
  const files = download(parseSite(read("./fixtures/bilingual.json")));
  const post = JSON.parse(files["content/collections/blog/en/small-flat.json"]);
  assert.equal(post.translationOf, "kucuk-daire");
  assert.equal("slug" in post, false, "the file name is the address");
  assert.match(files["README.md"], /content\/collections\/blog\/en\//);
});

test("language home pages never leave content/site.json, even marked as posts", () => {
  const site = parseSite(read("./fixtures/bilingual.json"));
  site.pages.find((p) => p.slug === "en").post = { date: "2026-01-01" };
  const { site: content, files } = splitPosts(site);
  assert.ok(content.pages.some((p) => p.slug === "en"));
  assert.ok(content.pages.some((p) => p.slug === ""));
  assert.equal(files["content/collections/blog/en.json"], undefined);
});

test("a site's own collection called blog keeps its name; the posts take the next free one", () => {
  assert.equal(postsCollectionName(undefined), "blog");
  assert.equal(postsCollectionName([{ name: "blog" }]), "posts");
  assert.equal(postsCollectionName([{ name: "blog" }, { name: "posts" }, { name: "blog-posts" }]), "blog-2");
  const site = parseSite(read("../data/demos/mimarlik.json"));
  site.collections = [...(site.collections ?? []), { name: "blog", label: "Notes", fields: [{ key: "title", label: "Title", type: "text" }], entries: [{ slug: "a", data: { title: "A note" } }] }];
  const files = download(site);
  assert.ok(files["content/collections/posts/kucuk-daire.json"]);
  assert.ok(files["content/collections/blog/a.json"]);
  const { site: back } = importFiles(files);
  assert.deepEqual(back.collections, byFile(site.collections));
  assert.deepEqual(back.pages, postsLast(site).pages);
});

test("version 2 and 3 records with posts open as version 4 with every post", () => {
  const current = parseSite(read("../data/demos/mimarlik.json"));
  for (const version of [2, 3]) {
    const old = { ...copy(read("../data/demos/mimarlik.json")), version };
    const site = parseSite(old);
    assert.equal(site.version, 4);
    assert.deepEqual(site.pages, current.pages);
  }
});

test("a 2.0 download, with its posts among the pages of site.json, imports with every post", () => {
  const site = parseSite(read("../data/demos/mimarlik.json"));
  const files = download(site);
  // The 2.0 layout: version 3, the posts in site.json, no post files.
  const old = JSON.parse(files["content/site.json"]);
  old.version = 3;
  old.collections = old.collections.filter((c) => c.kind !== "posts");
  for (const [path, text] of Object.entries(files)) {
    const m = /^content\/collections\/blog\/(.+)\.json$/.exec(path);
    if (m) old.pages.push({ slug: m[1], ...JSON.parse(text) });
  }
  const oldFiles = Object.fromEntries(Object.entries(files).filter(([p]) => !p.startsWith("content/collections/blog/")));
  oldFiles["content/site.json"] = JSON.stringify(old, null, 2);
  const { site: back } = importFiles(oldFiles);
  assert.equal(back.version, 4);
  assert.deepEqual(back.pages, postsLast(site).pages);
  // The next download moves them into their files.
  assert.deepEqual(download(back), files);
});

test("a post file added by hand becomes a post; one a 2.0 studio would refuse stays a page of its own", () => {
  const files = download(parseSite(read("../data/demos/mimarlik.json")));
  const post = JSON.parse(files["content/collections/blog/dogal-isik.json"]);
  files["content/collections/blog/yeni-yazi.json"] = JSON.stringify({ ...post, title: "New", slug: "ignored", post: { date: "2027-01-01" } });
  const { site } = importFiles(files);
  const added = site.pages.find((p) => p.slug === "yeni-yazi");
  assert.equal(added.title, "New");
  assert.deepEqual(added.post, { date: "2027-01-01" });
  assert.equal(site.pages.some((p) => p.slug === "ignored"), false, "the file name is the address");
});

test("post files that cannot be read are named, and badly named ones are read under a safe address", () => {
  const raw = { version: 4, meta: { lang: "tr", altLang: "en" }, pages: [{ slug: "", nodes: [] }, { slug: "about", nodes: [] }], collections: [{ name: "blog", label: "Blog", kind: "posts", fields: [] }] };
  const page = (title) => JSON.stringify({ title, post: { date: "2026-01-01" }, nodes: [] });
  const { raw: back, broken, renamed, read: handled } = joinPosts(raw, [
    { path: "content/collections/blog/good.json", text: page("Good") },
    { path: "content/collections/blog/Yeni Yazı.json", text: page("Hand named") },
    { path: "content/collections/blog/about.json", text: page("Taken") },
    { path: "content/collections/blog/en/hello.json", text: page("Hello") },
    { path: "content/collections/blog/de/hallo.json", text: page("Hallo") },
    { path: "content/collections/blog/broken.json", text: "{ nope" },
    { path: "content/collections/blog/list.json", text: "[]" },
  ]);
  assert.deepEqual(
    back.pages.map((p) => p.slug),
    ["", "about", "about-2", "en/hello", "good", "yeni-yazi"],
  );
  assert.deepEqual(renamed.map((r) => r.slug).sort(), ["about-2", "yeni-yazi"]);
  assert.deepEqual(broken.map((b) => b.path).sort(), [
    "content/collections/blog/broken.json",
    "content/collections/blog/de/hallo.json",
    "content/collections/blog/list.json",
  ]);
  assert.equal(handled.length, 7, "every post file is handled, read or not");
  assert.equal(back.collections, undefined, "the posts' collection is not a collection in the studio");
});

test("site.json read on its own drops the posts' collection, and the import says the posts are in the zip", () => {
  const files = download(parseSite(read("../data/demos/mimarlik.json")));
  const alone = core.validateAndRepairSite(JSON.parse(files["content/site.json"]), BLOCKS);
  assert.deepEqual(alone.repairs, []);
  assert.equal(alone.site.collections.some((c) => c.name === "blog"), false);
  assert.equal(alone.site.pages.some((p) => p.post), false);
});

test("the project's content.ts reads the posts back in as pages, Next and Astro", () => {
  const site = parseSite(read("../data/demos/mimarlik.json"));
  const next = download(site, "next")["app/content.ts"];
  assert.match(next, /readdirSync\(join\(root, folder\), \{ withFileTypes: true \}\)/);
  assert.match(next, /pages: \[\.\.\.content\.pages, \.\.\.postPages\(\)\]/);
  assert.match(next, /\.filter\(\(c\) => c\.kind !== "posts"\)/);
  const astro = download(site, "astro")["src/content.ts"];
  assert.match(astro, /import\.meta\.glob<Omit<Page, "slug">>\(\s*\["\/content\/collections\/blog\/\*\.json", "\/content\/collections\/blog\/\*\/\*\.json"\]/);
  // A site without posts keeps the plain content.
  const plain = download(parseSite(read("../data/landing.json")))["app/content.ts"];
  assert.match(plain, /export const data = site as unknown as Site;/);
  assert.doesNotMatch(plain, /postPages/);
});

/* ------------------------------------------------------------ npm run check */

function exportTo(site) {
  const dir = mkdtempSync(join(tmpdir(), "blog-check-"));
  const { files, assets } = buildProjectFiles(site, bundle);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  for (const [path, content] of Object.entries(assets)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), Buffer.from(content, "base64"));
  }
  return dir;
}

function check(dir) {
  const r = spawnSync(process.execPath, ["scripts/check.mjs"], { cwd: dir, encoding: "utf8" });
  // eslint-disable-next-line no-control-regex
  return { code: r.status, out: (r.stdout + r.stderr).replace(/\x1b\[\d+m/g, "") };
}

test("npm run check reads the post files: a problem is named with the post's file and line", () => {
  const dir = exportTo(parseSite(read("../data/demos/mimarlik.json")));
  try {
    assert.equal(check(dir).code, 0);
    const file = join(dir, "content/collections/blog/dogal-isik.json");
    const post = JSON.parse(readFileSync(file, "utf8"));
    post.post.date = "2026-02-31";
    writeFileSync(file, JSON.stringify(post, null, 2));
    const r = check(dir);
    assert.equal(r.code, 1);
    assert.match(r.out, /content\/collections\/blog\/dogal-isik\.json › post › date \(\d+\. satır\): "2026-02-31" bir tarih değil/);

    post.post.date = "2026-02-28";
    delete post.post;
    post.nodes[1].props.cover = { src: "/images/yok.webp", alt: "" };
    writeFileSync(file, JSON.stringify(post, null, 2));
    const r2 = check(dir);
    assert.equal(r2.code, 1);
    assert.match(r2.out, /! content\/collections\/blog\/dogal-isik\.json: bu dosya blogun klasöründe ama "post"/);
    assert.match(r2.out, /✗ content\/collections\/blog\/dogal-isik\.json › PostHeader \([^)]*\) › cover \(\d+\. satır\): görselin bir açıklaması/);

    mkdirSync(join(dir, "content/collections/blog/de"));
    writeFileSync(join(dir, "content/collections/blog/de/hallo.json"), "{}");
    assert.match(check(dir).out, /content\/collections\/blog\/de\/hallo\.json: "de" sitenin ikinci dili değil/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("npm run check: a post's address taken by a page is an error, and links to posts are links to pages", () => {
  const site = parseSite(read("../data/demos/mimarlik.json"));
  const dir = exportTo(site);
  try {
    const content = JSON.parse(readFileSync(join(dir, "content/site.json"), "utf8"));
    content.pages.push({ ...content.pages[1], slug: "dogal-isik" });
    writeFileSync(join(dir, "content/site.json"), JSON.stringify(content, null, 2));
    const r = check(dir);
    assert.equal(r.code, 1);
    assert.match(r.out, /content\/collections\/blog\/dogal-isik\.json.*"dogal-isik" sayfa adresi iki kez kullanılmış/);
    assert.doesNotMatch(r.out, /\/dogal-isik, which is not a page|\/dogal-isik adresine bağlanıyor/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

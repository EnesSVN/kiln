import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { entryPagesIssue, entrySlug, withoutEntryPages, joinCollections, parseEntryPath, splitCollections } from "../lib/collections-core.mjs";
import { buildProjectFiles } from "../lib/export-core.mjs";
import * as bundle from "../generated/files.mjs";

const { SiteSchema } = await import("../.test-build/lib/schema.js");
const site = () => JSON.parse(readFileSync(new URL("./fixtures/collections.json", import.meta.url), "utf8"));

test("collections: one file per entry, and back again without a loss", () => {
  const { site: content, files } = splitCollections(site());
  assert.ok(content.collections.every((c) => !("entries" in c)), "site.json keeps only the field lists");
  assert.deepEqual(Object.keys(files).sort(), [
    "content/collections/projects/alsancak-daire.json",
    "content/collections/projects/bornova-ofis.json",
    "content/collections/projects/urla-kafe.json",
    "content/collections/team/deniz-kaya.json",
    "content/collections/team/ece-arslan.json",
  ]);
  const back = joinCollections(
    content,
    Object.entries(files).map(([path, text]) => ({ path, text })),
  );
  const sorted = (s) => s.collections.map((c) => ({ ...c, entries: [...c.entries].sort((a, b) => (a.slug < b.slug ? -1 : 1)) }));
  assert.deepEqual(sorted(back.raw), sorted(site()));
  assert.deepEqual(back.unknown, []);
  assert.deepEqual(back.broken, []);
});

test("collections: an unknown folder and a broken file are reported, not read", () => {
  const { site: content } = splitCollections(site());
  const back = joinCollections(content, [
    { path: "content/collections/blog/a.json", text: "{}" },
    { path: "content/collections/team/x.json", text: "{ nope" },
    { path: "content/collections/team/list.json", text: "[1]" },
  ]);
  assert.deepEqual(back.unknown, ["blog"]);
  assert.deepEqual(back.broken.map((b) => b.path), ["content/collections/team/x.json", "content/collections/team/list.json"]);
  assert.equal(parseEntryPath("content/collections/team/a/b.json"), null);
});

test("collections: the schema takes them and rejects a bad name or a repeated entry", () => {
  assert.ok(SiteSchema.safeParse(site()).success);
  const bad = site();
  bad.collections[0].name = "Projects";
  bad.collections[1].entries.push({ ...bad.collections[1].entries[0] });
  const r = SiteSchema.safeParse(bad);
  assert.equal(r.success, false);
  const paths = r.error.issues.map((i) => i.path.join("."));
  assert.ok(paths.includes("collections.0.name"), paths.join(" | "));
  assert.ok(paths.includes("collections.1.entries.2.slug"), paths.join(" | "));
});

test("collections: entry images go out to files and need alt text", () => {
  const s = site();
  s.collections[0].entries[0].data.cover = {
    src: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYPj/HwADAgH/eL9GtQAAAABJRU5ErkJggg==",
    alt: "A photo",
  };
  const { files, assets } = buildProjectFiles(s, bundle);
  const entry = JSON.parse(files["content/collections/projects/alsancak-daire.json"]);
  assert.match(entry.cover.src, /^\/images\/.+\.png$/);
  assert.ok(assets[`public${entry.cover.src}`]);
  s.collections[0].entries[0].data.cover.alt = "";
  assert.throws(() => buildProjectFiles(s, bundle), /alt/);
});

test("collections: a new entry's slug is unique and address safe", () => {
  assert.equal(entrySlug("Çamlık Evi", []), "camlik-evi");
  assert.equal(entrySlug("Çamlık Evi", ["camlik-evi"]), "camlik-evi-2");
  assert.equal(entrySlug("!!!", []), "entry");
});

test("collections: an entry file named by hand is kept under an address-safe name", () => {
  const { site: content } = splitCollections(site());
  const back = joinCollections(content, [
    { path: "content/collections/team/Yeni Üye.json", text: '{ "name": "Yeni Üye" }' },
    { path: "content/collections/team/yeni-uye.json", text: '{ "name": "Başka" }' },
  ]);
  const team = back.raw.collections.find((c) => c.name === "team");
  assert.deepEqual(team.entries.map((e) => e.slug).sort(), ["yeni-uye", "yeni-uye-2"]);
  assert.equal(back.renamed.length, 1);
  assert.equal(back.renamed[0].path, "content/collections/team/Yeni Üye.json");
});

test("collections: a name from a label always fits the name rule and is unique", async () => {
  const { collectionName, COLLECTION_NAME_PATTERN } = await import("../lib/collections-core.mjs");
  assert.equal(collectionName("2 Projects", ["projects"]), "projects-2");
  assert.equal(collectionName("Ürün Kataloğu", []), "urun-katalogu");
  assert.equal(collectionName("123", []), "collection");
  assert.equal(collectionName("日本", []), "collection");
  assert.equal(collectionName("Entry list", []), "entry-list");
  const long = collectionName("a".repeat(45), []);
  assert.ok(COLLECTION_NAME_PATTERN.test(long) && long.length <= 40, long);
  const taken = Array.from({ length: 12 }, (_, i) => (i ? `${"b".repeat(36)}-${i + 1}` : "b".repeat(36)));
  const next = collectionName("b".repeat(50), taken);
  assert.ok(COLLECTION_NAME_PATTERN.test(next) && !taken.includes(next), next);
});

test("collections: a card's link that could run code is dropped", async () => {
  const { collectionCards } = await import("../.test-build/lib/collections.js");
  const collection = {
    name: "p",
    label: "P",
    fields: [
      { key: "title", label: "Title", type: "text" },
      { key: "url", label: "Link", type: "link" },
    ],
    entries: [
      { slug: "a", data: { title: "A", url: "javascript:alert(1)" } },
      { slug: "b", data: { title: "B", url: "/projeler/b" } },
      { slug: "c", data: { title: "C", url: " data:text/html,x" } },
      { slug: "d", data: { title: "D", url: "projeler/d" } },
      { slug: "e", data: { title: "E", url: "//evil.example" } },
      { slug: "f", data: { title: "F", url: "www.ornek.com/iletisim" } },
    ],
  };
  assert.deepEqual(
    collectionCards(collection).map((c) => c.href),
    [undefined, "/projeler/b", undefined, "/projeler/d", undefined, "https://www.ornek.com/iletisim"],
  );
});

test("collections: past the editor's limit, entry files are named and not read", () => {
  const { site: content } = splitCollections(site());
  const files = Array.from({ length: 1003 }, (_, i) => ({
    path: `content/collections/team/m${String(i).padStart(4, "0")}.json`,
    text: '{ "name": "M" }',
  }));
  const back = joinCollections({ ...content, collections: content.collections.map((c) => ({ ...c, entries: [] })) }, files);
  const team = back.raw.collections.find((c) => c.name === "team");
  assert.equal(team.entries.length, 1000);
  assert.deepEqual(back.overLimit, ["content/collections/team/m1000.json", "content/collections/team/m1001.json", "content/collections/team/m1002.json"]);
  assert.ok(team.entries.every((e) => !("path" in e)));
});

test("collections: entries written in site.json count toward the limit too, and a left-out file is not reported as renamed", () => {
  const { site: content } = splitCollections(site());
  const inline = Array.from({ length: 1000 }, (_, i) => ({ slug: `a${String(i).padStart(4, "0")}`, data: { name: "A" } }));
  const raw = { ...content, collections: content.collections.map((c) => (c.name === "team" ? { ...c, entries: inline } : c)) };
  const back = joinCollections(raw, [
    { path: "content/collections/team/Zz Üye.json", text: '{ "name": "Z" }' },
    { path: "content/collections/team/0first.json", text: '{ "name": "B" }' },
  ]);
  const team = back.raw.collections.find((c) => c.name === "team");
  assert.equal(team.entries.length, 1000);
  assert.equal(team.entries[0].slug, "0first");
  assert.deepEqual(back.overLimit, ["site.json › team/a0999", "content/collections/team/Zz Üye.json"]);
  assert.deepEqual(back.renamed, []);
});

test("collections: a hand-written name or slug that could leave the project stops the export", () => {
  for (const edit of [
    (s) => (s.collections[0].name = "../../x"),
    (s) => (s.collections[0].entries[0].slug = "../../../evil"),
  ]) {
    const s = site();
    edit(s);
    assert.throws(() => buildProjectFiles(s, bundle), /collection or entry names cannot be used/);
  }
});

test("collections: the feed keeps the entry's own slug, and accents are dropped from new names", () => {
  const s = site();
  s.collections[0].fields.push({ key: "slug", label: "Slug", type: "text" });
  s.collections[0].entries[0].data.slug = "Home Page";
  const { files } = buildProjectFiles(s, bundle);
  const route = files[`app/${s.collections[0].name}.json/route.ts`];
  assert.match(route, /\(\{ \.\.\.e\.data, slug: e\.slug \}\)/);
  assert.equal(entrySlug("Crème brûlée", []), "creme-brulee");
  assert.equal(entrySlug("Größe", []), "grosse");
});

test("collections: a renamed file does not take the name of an entry kept in site.json", () => {
  const { site: content } = splitCollections(site());
  const raw = {
    ...content,
    collections: content.collections.map((c) =>
      c.name === "team" ? { ...c, entries: [{ slug: "yeni-uye", data: { name: "Eski" } }] } : c,
    ),
  };
  const back = joinCollections(raw, [{ path: "content/collections/team/Yeni Üye.json", text: '{ "name": "Yeni" }' }]);
  const team = back.raw.collections.find((c) => c.name === "team");
  assert.deepEqual(team.entries.map((e) => [e.slug, e.data.name]), [["yeni-uye", "Eski"], ["yeni-uye-2", "Yeni"]]);
});

test("entry pages: a collection with pages gets one route for its entries, and cards point at them", async () => {
  const s = site();
  const { files } = buildProjectFiles(s, bundle);
  const projects = s.collections.find((c) => c.pages);
  assert.ok(projects, "the fixture has a collection with entry pages");
  assert.ok(files[`app/${projects.name}/[slug]/page.tsx`]);
  assert.match(files[`app/${projects.name}/[slug]/page.tsx`], new RegExp(`const NAME = "${projects.name}";`));
  assert.match(files["app/sitemap.ts"], /entryPages\(\)\.map/);
  assert.match(files["app/content.ts"], /export function entryPages\(\)/);
  const team = s.collections.find((c) => !c.pages);
  assert.equal(files[`app/${team.name}/[slug]/page.tsx`], undefined);
  const astro = buildProjectFiles(s, bundle, { target: "astro" }).files;
  assert.ok(astro[`src/pages/${projects.name}/[slug].astro`]);
  assert.match(astro["src/pages/sitemap.xml.ts"], /entryPages\(\)/);

  const { collectionCards } = await import("../.test-build/lib/collections.js");
  const cards = collectionCards({ ...projects, entries: [{ slug: "a", data: { title: "A" } }] });
  assert.equal(cards[0].page, `/${projects.name}/a`);
  assert.equal(cards[0].href, `/${projects.name}/a`);
});

test("entry pages: without them the sitemap and content code stay as they were", () => {
  const s = site();
  for (const c of s.collections) delete c.pages;
  const { files } = buildProjectFiles(s, bundle);
  assert.doesNotMatch(files["app/sitemap.ts"], /entryPages/);
  assert.doesNotMatch(files["app/content.ts"], /entryPages/);
  assert.ok(!Object.keys(files).some((p) => p.endsWith("[slug]/page.tsx") && p !== "app/[slug]/page.tsx"));
});

test("entry pages: a name that is a site address or the second language cannot have them", () => {
  for (const [name, altLang, issue] of [["api", undefined, "reserved"], ["images", undefined, "reserved"], ["en", "en", "altLang"], ["projects", "en", null]]) {
    assert.equal(entryPagesIssue(name, altLang), issue, name);
  }
  const s = site();
  s.collections[0].name = "sitemap";
  s.collections[0].pages = true;
  assert.equal(SiteSchema.safeParse(s).success, false);
  assert.throws(() => buildProjectFiles(s, bundle), /collection or entry names cannot be used/);
  s.collections[0].pages = undefined;
  assert.equal(SiteSchema.safeParse(s).success, true);
});

test("entry pages: addresses are encoded, and the studio shows cards without them", async () => {
  const { collectionCards } = await import("../.test-build/lib/collections.js");
  const projects = { ...site().collections.find((c) => c.pages), entries: [{ slug: "Yeni Proje", data: { title: "Y" } }] };
  assert.equal(collectionCards(projects)[0].page, `/${projects.name}/Yeni%20Proje`);
  const [studio] = withoutEntryPages([projects]);
  assert.equal(studio.pages, undefined);
  assert.equal(collectionCards(studio)[0].href, undefined);
  assert.equal(projects.pages, true);
});

test("collections: a bare domain is another site, a plain path is from the root, a file is a path", async () => {
  const { collectionCards } = await import("../.test-build/lib/collections.js");
  const links = ["example.com", "instagram.com/studio", "hakkimizda", "plan.pdf", "#iletisim"];
  const collection = {
    name: "p",
    label: "P",
    fields: [
      { key: "title", label: "Title", type: "text" },
      { key: "url", label: "Link", type: "link" },
    ],
    entries: links.map((url, i) => ({ slug: `e${i}`, data: { title: String(i), url } })),
  };
  assert.deepEqual(collectionCards(collection).map((c) => c.href), [
    "https://example.com",
    "https://instagram.com/studio",
    "/hakkimizda",
    "/plan.pdf",
    "#iletisim",
  ]);
});

test("collections: with collections, the one-page README says to import the zip, not site.json", () => {
  const s = site();
  s.pages = s.pages.slice(0, 1);
  const { files } = buildProjectFiles(s, bundle);
  assert.doesNotMatch(files["README.md"], /content\/site\.json` dosyasını|zip or `content\/site\.json`/);
});

test("collections: a value carried to a field's new type is kept wherever it fits", async () => {
  const { convertValue } = await import("../lib/collections-core.mjs");
  const cases = [
    ["Mutfak", { type: "textarea" }, "Mutfak", true],
    [120, { type: "text" }, "120", true],
    ["120", { type: "number" }, 120, true],
    ["12,5", { type: "number" }, 12.5, true],
    ["120 m²", { type: "number" }, null, false],
    ["1.200", { type: "number" }, null, false],
    ["1,200", { type: "number" }, null, false],
    ["0x10", { type: "number" }, null, false],
    ["007", { type: "number" }, null, false],
    ["0,5", { type: "number" }, 0.5, true],
    ["2026-02-30", { type: "date" }, "", false],
    ["Ofis ", { type: "select", options: ["Ofis"] }, "Ofis", true],
    [3, { type: "select", options: ["3"] }, "3", true],
    ["", { type: "select", options: ["Ofis"] }, "", true],
    ["2026-05-02", { type: "date" }, "2026-05-02", true],
    ["Ofis", { type: "select", options: ["Ofis", "Konut"] }, "Ofis", true],
    ["Villa", { type: "select", options: ["Ofis"] }, "", false],
    ["", { type: "number" }, null, true],
    [0, { type: "text" }, "0", true],
    ["Line 1\nLine 2", { type: "text" }, "Line 1 Line 2", false],
    ["Line 1\nLine 2", { type: "textarea" }, "Line 1\nLine 2", true],
    [{ src: "/a.webp", alt: "a" }, { type: "text" }, "", false],
    [{ src: "", alt: "Front" }, { type: "text" }, "", false],
  ];
  for (const [value, field, expected, kept] of cases) {
    assert.deepEqual(convertValue(value, field), { value: expected, kept }, JSON.stringify([value, field]));
  }
});

test("collections: an entry is never named like a route of its folder", () => {
  assert.equal(entrySlug("Index", []), "index-2");
  assert.equal(entrySlug("opengraph image", []), "opengraph-image-2");
  const joined = joinCollections(
    { collections: [{ name: "projects", label: "P", fields: [{ key: "title", label: "T", type: "text" }] }] },
    [{ path: "content/collections/projects/index.json", text: '{"title":"A"}' }],
  );
  assert.deepEqual(joined.raw.collections[0].entries.map((e) => e.slug), ["index-2"]);
});

test("collections: a page at a collection's address keeps its own social card next to the entry pages", () => {
  const s = JSON.parse(readFileSync(new URL("./fixtures/collections.json", import.meta.url), "utf8"));
  s.pages.push({ ...structuredClone(s.pages[1]), slug: "projects", title: "Projects" });
  const { files } = buildProjectFiles(s, bundle);
  assert.ok(files["app/projects/[slug]/page.tsx"]);
  assert.match(files["app/projects/opengraph-image.tsx"], /slug: "projects"/);
});

test("collections: entries and lists in site.json past the rules are renamed or cut, never lost whole", async () => {
  const { joinCollections, COLLECTION_LIMIT } = await import("../lib/collections-core.mjs");
  const fields = Array.from({ length: COLLECTION_LIMIT.fields + 2 }, (_, i) => ({ key: `f${i}`, label: `F${i}`, type: "text" }));
  const raw = {
    collections: [
      { name: "projects", label: "Projects", fields, entries: [{ slug: "Kitchen", data: { f0: "A", [`f${COLLECTION_LIMIT.fields}`]: "cut" } }, { slug: "kitchen", data: { f0: "B" } }, { slug: "kitchen", data: { f0: "C" } }] },
      ...Array.from({ length: COLLECTION_LIMIT.collections }, (_, i) => ({ name: `c${i}`, label: `C${i}`, fields: [{ key: "t", label: "T", type: "text" }] })),
    ],
  };
  const joined = joinCollections(raw, []);
  const projects = joined.raw.collections[0];
  assert.equal(joined.raw.collections.length, COLLECTION_LIMIT.collections);
  assert.equal(projects.fields.length, COLLECTION_LIMIT.fields);
  assert.deepEqual(projects.entries.map((e) => e.data.f0).sort(), ["A", "B", "C"]);
  assert.equal(new Set(projects.entries.map((e) => e.slug)).size, 3);
  assert.ok(projects.entries.every((e) => !(`f${COLLECTION_LIMIT.fields}` in e.data)), "a cut field's values go with it");
  assert.equal(joined.renamed.length, 2);
  assert.ok(joined.overLimit.includes(`site.json › c${COLLECTION_LIMIT.collections - 1}`));
  assert.ok(joined.overLimit.includes(`site.json › projects › f${COLLECTION_LIMIT.fields}`));
});

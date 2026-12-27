import assert from "node:assert/strict";
import test from "node:test";

/**
 * M64: the recovery file downloaded from the broken-record strip hit the
 * same schema and could not be loaded back. lib/site-repair.ts fixes each
 * schema problem with the least data loss and lists every repair it made.
 */
const { repairSite } = await import("../.test-build/lib/site-repair.js");
const core = await import("../.test-build/lib/import-core.js");
const { SiteSchema } = await import("../.test-build/lib/schema.js");

const site = () => ({
  id: "s1",
  version: 2,
  meta: { title: "Deneme", description: "", lang: "tr" },
  tokens: {
    colors: { bg: "#fff", fg: "#000", muted: "#666", primary: "#123456", primaryFg: "#fff", border: "#eee" },
    font: { heading: "inter", body: "inter" },
    scale: { h1: 65, h2: 33, h3: 21, body: 17 },
    radius: 8,
    spacing: "normal",
  },
  pages: [
    {
      slug: "",
      title: "Ana sayfa",
      nodes: [
        { id: "n1", type: "CTA", props: { title: "Ara" } },
        { id: "n2", type: "CTA", props: { title: "Yaz" } },
      ],
    },
  ],
});

const valid = (s) => assert.ok(SiteSchema.safeParse(s).success, "the repaired site must pass the schema");

test("a sound site comes back without repairs", () => {
  const result = repairSite(site());
  assert.deepEqual(result.repairs, []);
  assert.equal(result.site.meta.title, "Deneme");
});

test("a broken theme value goes back to the default, the other theme values stay", () => {
  const s = site();
  s.tokens.scale.h1 = "büyük";
  const result = repairSite(s);
  valid(result.site);
  assert.equal(typeof result.site.tokens.scale.h1, "number");
  assert.equal(result.site.tokens.scale.h2, 33);
  assert.equal(result.site.tokens.colors.primary, "#123456");
  assert.deepEqual(result.repairs, [{ path: "tokens.scale.h1", transaction: "fallback" }]);
});

test("missing meta and version are filled with defaults, the pages stay", () => {
  const s = site();
  delete s.meta;
  s.version = "iki";
  const result = repairSite(s);
  valid(result.site);
  assert.equal(result.site.version, 4);
  assert.equal(result.site.pages[0].nodes.length, 2);
});

test("an invalid page address gets a new address, the page and its content stay", () => {
  const s = site();
  s.pages.push({ slug: "Hakkımızda!", title: "Hakkımızda", nodes: [{ id: "h", type: "CTA", props: {} }] });
  const result = repairSite(s);
  valid(result.site);
  assert.equal(result.site.pages.length, 2);
  assert.equal(result.site.pages[1].slug, "sayfa-2");
  assert.equal(result.site.pages[1].nodes[0].id, "h");
  assert.deepEqual(result.repairs, [{ path: "pages.1.slug", transaction: "path" }]);
});

test("a second home page gets a new address; on a site without a home page the first page becomes the home page", () => {
  const pad2 = site();
  pad2.pages.push({ slug: "", title: "Kopya", nodes: [] });
  const a = repairSite(pad2);
  valid(a.site);
  assert.deepEqual(a.site.pages.map((p) => p.slug), ["", "sayfa-2"]);

  const blank = site();
  blank.pages[0].slug = "giris";
  const b = repairSite(blank);
  valid(b.site);
  assert.equal(b.site.pages[0].slug, "");
});

test("a broken page title is not deleted, it gets the default title", () => {
  const s = site();
  s.pages.push({ slug: "iletisim", title: null, nodes: [] });
  const result = repairSite(s);
  valid(result.site);
  assert.equal(result.site.pages.length, 2);
  assert.equal(result.site.pages[1].title, "Sayfa 2");
});

test("a block without a type is removed, the others stay", () => {
  const s = site();
  delete s.pages[0].nodes[0].type;
  const result = repairSite(s);
  valid(result.site);
  assert.deepEqual(result.site.pages[0].nodes.map((n) => n.id), ["n2"]);
  assert.deepEqual(result.repairs, [{ path: "pages.0.nodes.0", transaction: "removed" }]);
});

test("an optional broken field is deleted", () => {
  const s = site();
  s.meta.business = "Kiln Ltd";
  const result = repairSite(s);
  valid(result.site);
  assert.equal(result.site.meta.business, undefined);
  assert.deepEqual(result.repairs, [{ path: "meta.business", transaction: "deleted" }]);
});

test("an old one-page record is repaired too", () => {
  const { pages, ...max } = site();
  const old = { ...max, version: 1, nodes: pages[0].nodes };
  old.tokens.radius = "yuvarlak";
  const result = repairSite(old);
  valid(result.site);
  assert.equal(result.site.pages[0].nodes.length, 2);
});

test("the input is not changed; a non-object input cannot be repaired", () => {
  const s = site();
  s.tokens.radius = "yuvarlak";
  const once = JSON.stringify(s);
  repairSite(s);
  assert.equal(JSON.stringify(s), once);
  assert.equal(repairSite("metin"), null);
  assert.equal(repairSite([site()]), null);
});

test("M64: a recovery file is repaired and opened when loading back", () => {
  const s = site();
  s.meta.title = 42;
  // Strict validation rejects it as before...
  assert.throws(() => core.validateSite(s, ["CTA"]), (e) => e.key === "importSchema");
  // ...loading back repairs and opens it, and says what it changed.
  const { site: opened, repairs } = core.validateAndRepairSite(s, ["CTA"]);
  valid(opened);
  assert.equal(opened.pages[0].nodes.length, 2);
  assert.deepEqual(repairs, [{ path: "meta.title", transaction: "fallback" }]);
});

test("M64: a repaired file keeps its unknown block", () => {
  const s = site();
  s.meta.title = 42;
  s.pages[0].nodes.push({ id: "x", type: "Pricing2", props: {} });
  const { site: opened } = core.validateAndRepairSite(s, ["CTA"]);
  assert.ok(opened.pages[0].nodes.some((n) => n.type === "Pricing2"));
});

test("M64: a file that cannot be repaired is rejected with the schema error", () => {
  assert.throws(
    () => core.validateAndRepairSite([1, 2], ["CTA"]),
    (e) => e.key === "importSchema",
  );
});

test("a site from a newer studio is not repaired, neither directly nor on import", () => {
  const newer = { ...site(), version: 5, collections: [{ name: "products" }] };
  assert.equal(repairSite(newer), null);
  assert.throws(
    () => core.validateAndRepairSite(newer, ["CTA"]),
    (err) => err instanceof core.RestoreError && err.key === "importNewer",
  );
  assert.ok(repairSite({ ...site(), version: 1 }), "an older version is still migrated");
});

test("a link saved to a header's old generated id points at its new id", () => {
  const raw = site();
  raw.pages[0].nodes[0].props.cta = { label: "Top", href: "#kiln-header-n1" };
  raw.pages[0].nodes[1].props.cta = { label: "Back", href: "/hakkimizda#kiln-header-n9" };
  const parsed = SiteSchema.parse(raw);
  assert.equal(parsed.pages[0].nodes[0].props.cta.href, "#site-header-n1");
  assert.equal(parsed.pages[0].nodes[1].props.cta.href, "/hakkimizda#site-header-n9");
  const untouched = site();
  assert.deepEqual(SiteSchema.parse(untouched), SiteSchema.parse(site()));
  // Another site's link and a text that mentions the id are not this site's links.
  const other = site();
  other.pages[0].nodes[0].props.cta = { label: "Partner", href: "https://partner.example/#kiln-header-n1" };
  other.pages[0].nodes[1].props.cta = { label: "See #kiln-header-n2 for more", href: "/" };
  const kept = SiteSchema.parse(other);
  assert.equal(kept.pages[0].nodes[0].props.cta.href, "https://partner.example/#kiln-header-n1");
  assert.equal(kept.pages[0].nodes[1].props.cta.label, "See #kiln-header-n2 for more");
});

test("an old header link inside a text is moved too, and an entry with a route's name keeps its data", () => {
  const raw = site();
  raw.pages[0].nodes[0].props.cta = { label: "Top", href: "/" };
  raw.pages[0].nodes[0].props.title = "See [the menu](#kiln-header-n1) and [the partner](https://x.example/#kiln-header-n1)";
  raw.collections = [
    { name: "projects", label: "P", fields: [{ key: "title", label: "T", type: "text" }], entries: [{ slug: "index", data: { title: "A" } }] },
  ];
  const parsed = SiteSchema.parse(raw);
  assert.equal(parsed.pages[0].nodes[0].props.title, "See [the menu](#site-header-n1) and [the partner](https://x.example/#kiln-header-n1)");
  assert.deepEqual(parsed.collections[0].entries, [{ slug: "index-2", data: { title: "A" } }]);
});

test("version 2 and 3 sites open as version 4 unchanged; a newer one is refused", () => {
  const current = SiteSchema.parse({ ...site(), version: 4 });
  for (const version of [2, 3]) {
    const old = { ...site(), version };
    const parsed = SiteSchema.parse(old);
    assert.equal(parsed.version, 4);
    assert.deepEqual(parsed.pages, current.pages);
    assert.deepEqual(parsed.meta, old.meta);
  }
  assert.equal(repairSite({ ...site(), version: 5 }), null);
});

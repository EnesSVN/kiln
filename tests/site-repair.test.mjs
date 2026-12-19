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

const valid = (s) => assert.ok(SiteSchema.safeParse(s).success, "onarılan site şemadan geçmeli");

test("sağlam site onarımsız dönüyor", () => {
  const result = repairSite(site());
  assert.deepEqual(result.repairs, []);
  assert.equal(result.site.meta.title, "Deneme");
});

test("bozuk tema değeri varsayılana dönüyor, öteki tema değerleri kalıyor", () => {
  const s = site();
  s.tokens.scale.h1 = "büyük";
  const result = repairSite(s);
  valid(result.site);
  assert.equal(typeof result.site.tokens.scale.h1, "number");
  assert.equal(result.site.tokens.scale.h2, 33);
  assert.equal(result.site.tokens.colors.primary, "#123456");
  assert.deepEqual(result.repairs, [{ path: "tokens.scale.h1", transaction: "fallback" }]);
});

test("eksik meta ve sürüm varsayılanla tamamlanıyor, sayfalar kalıyor", () => {
  const s = site();
  delete s.meta;
  s.version = "iki";
  const result = repairSite(s);
  valid(result.site);
  assert.equal(result.site.version, 2);
  assert.equal(result.site.pages[0].nodes.length, 2);
});

test("geçersiz sayfa adresi yeni adres alıyor, sayfa ve içeriği kalıyor", () => {
  const s = site();
  s.pages.push({ slug: "Hakkımızda!", title: "Hakkımızda", nodes: [{ id: "h", type: "CTA", props: {} }] });
  const result = repairSite(s);
  valid(result.site);
  assert.equal(result.site.pages.length, 2);
  assert.equal(result.site.pages[1].slug, "sayfa-2");
  assert.equal(result.site.pages[1].nodes[0].id, "h");
  assert.deepEqual(result.repairs, [{ path: "pages.1.slug", transaction: "path" }]);
});

test("ikinci ana sayfa yeni adres alıyor; ana sayfasız sitede ilk sayfa ana sayfa oluyor", () => {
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

test("bozuk sayfa başlığı siliniyor değil varsayılan başlık alıyor", () => {
  const s = site();
  s.pages.push({ slug: "iletisim", title: null, nodes: [] });
  const result = repairSite(s);
  valid(result.site);
  assert.equal(result.site.pages.length, 2);
  assert.equal(result.site.pages[1].title, "Sayfa 2");
});

test("tipi olmayan blok kaldırılıyor, ötekiler kalıyor", () => {
  const s = site();
  delete s.pages[0].nodes[0].type;
  const result = repairSite(s);
  valid(result.site);
  assert.deepEqual(result.site.pages[0].nodes.map((n) => n.id), ["n2"]);
  assert.deepEqual(result.repairs, [{ path: "pages.0.nodes.0", transaction: "removed" }]);
});

test("isteğe bağlı bozuk alan siliniyor", () => {
  const s = site();
  s.meta.business = "Kiln Ltd";
  const result = repairSite(s);
  valid(result.site);
  assert.equal(result.site.meta.business, undefined);
  assert.deepEqual(result.repairs, [{ path: "meta.business", transaction: "deleted" }]);
});

test("eski tek sayfalık kayıt da onarılıyor", () => {
  const { pages, ...max } = site();
  const old = { ...max, version: 1, nodes: pages[0].nodes };
  old.tokens.radius = "yuvarlak";
  const result = repairSite(old);
  valid(result.site);
  assert.equal(result.site.pages[0].nodes.length, 2);
});

test("girdi değiştirilmiyor; nesne olmayan girdi onarılamıyor", () => {
  const s = site();
  s.tokens.radius = "yuvarlak";
  const once = JSON.stringify(s);
  repairSite(s);
  assert.equal(JSON.stringify(s), once);
  assert.equal(repairSite("metin"), null);
  assert.equal(repairSite([site()]), null);
});

test("M64: kurtarma dosyası geri yüklemede onarılıp açılıyor", () => {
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

test("M64: onarılan dosyada bilinmeyen blok yine adıyla reddediliyor", () => {
  const s = site();
  s.meta.title = 42;
  s.pages[0].nodes.push({ id: "x", type: "Pricing2", props: {} });
  assert.throws(
    () => core.validateAndRepairSite(s, ["CTA"]),
    (e) => e.key === "importUnknownBlocks" && e.detail === "Pricing2",
  );
});

test("M64: onarılamayan dosya şema hatasıyla reddediliyor", () => {
  assert.throws(
    () => core.validateAndRepairSite([1, 2], ["CTA"]),
    (e) => e.key === "importSchema",
  );
});

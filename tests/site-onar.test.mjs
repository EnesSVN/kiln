import assert from "node:assert/strict";
import test from "node:test";

/**
 * M64: Bozuk kayıt şeridinin indirdiği kurtarma dosyası aynı şemaya takılıp
 * geri yüklenemiyordu. lib/site-onar.ts şemanın her sorununu en az veri
 * kaybıyla gideriyor ve yaptığı her onarımı listeliyor.
 */
const { siteyiOnar } = await import("../.test-build/lib/site-onar.js");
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

const gecerli = (s) => assert.ok(SiteSchema.safeParse(s).success, "onarılan site şemadan geçmeli");

test("sağlam site onarımsız dönüyor", () => {
  const sonuc = siteyiOnar(site());
  assert.deepEqual(sonuc.onarimlar, []);
  assert.equal(sonuc.site.meta.title, "Deneme");
});

test("bozuk tema değeri varsayılana dönüyor, öteki tema değerleri kalıyor", () => {
  const s = site();
  s.tokens.scale.h1 = "büyük";
  const sonuc = siteyiOnar(s);
  gecerli(sonuc.site);
  assert.equal(typeof sonuc.site.tokens.scale.h1, "number");
  assert.equal(sonuc.site.tokens.scale.h2, 33);
  assert.equal(sonuc.site.tokens.colors.primary, "#123456");
  assert.deepEqual(sonuc.onarimlar, [{ yol: "tokens.scale.h1", islem: "varsayilan" }]);
});

test("eksik meta ve sürüm varsayılanla tamamlanıyor, sayfalar kalıyor", () => {
  const s = site();
  delete s.meta;
  s.version = "iki";
  const sonuc = siteyiOnar(s);
  gecerli(sonuc.site);
  assert.equal(sonuc.site.version, 2);
  assert.equal(sonuc.site.pages[0].nodes.length, 2);
});

test("geçersiz sayfa adresi yeni adres alıyor, sayfa ve içeriği kalıyor", () => {
  const s = site();
  s.pages.push({ slug: "Hakkımızda!", title: "Hakkımızda", nodes: [{ id: "h", type: "CTA", props: {} }] });
  const sonuc = siteyiOnar(s);
  gecerli(sonuc.site);
  assert.equal(sonuc.site.pages.length, 2);
  assert.equal(sonuc.site.pages[1].slug, "sayfa-2");
  assert.equal(sonuc.site.pages[1].nodes[0].id, "h");
  assert.deepEqual(sonuc.onarimlar, [{ yol: "pages.1.slug", islem: "adres" }]);
});

test("ikinci ana sayfa yeni adres alıyor; ana sayfasız sitede ilk sayfa ana sayfa oluyor", () => {
  const iki = site();
  iki.pages.push({ slug: "", title: "Kopya", nodes: [] });
  const a = siteyiOnar(iki);
  gecerli(a.site);
  assert.deepEqual(a.site.pages.map((p) => p.slug), ["", "sayfa-2"]);

  const hic = site();
  hic.pages[0].slug = "giris";
  const b = siteyiOnar(hic);
  gecerli(b.site);
  assert.equal(b.site.pages[0].slug, "");
});

test("bozuk sayfa başlığı siliniyor değil varsayılan başlık alıyor", () => {
  const s = site();
  s.pages.push({ slug: "iletisim", title: null, nodes: [] });
  const sonuc = siteyiOnar(s);
  gecerli(sonuc.site);
  assert.equal(sonuc.site.pages.length, 2);
  assert.equal(sonuc.site.pages[1].title, "Sayfa 2");
});

test("tipi olmayan blok kaldırılıyor, ötekiler kalıyor", () => {
  const s = site();
  delete s.pages[0].nodes[0].type;
  const sonuc = siteyiOnar(s);
  gecerli(sonuc.site);
  assert.deepEqual(sonuc.site.pages[0].nodes.map((n) => n.id), ["n2"]);
  assert.deepEqual(sonuc.onarimlar, [{ yol: "pages.0.nodes.0", islem: "kaldirildi" }]);
});

test("isteğe bağlı bozuk alan siliniyor", () => {
  const s = site();
  s.meta.business = "Kiln Ltd";
  const sonuc = siteyiOnar(s);
  gecerli(sonuc.site);
  assert.equal(sonuc.site.meta.business, undefined);
  assert.deepEqual(sonuc.onarimlar, [{ yol: "meta.business", islem: "silindi" }]);
});

test("eski tek sayfalık kayıt da onarılıyor", () => {
  const { pages, ...ust } = site();
  const eski = { ...ust, version: 1, nodes: pages[0].nodes };
  eski.tokens.radius = "yuvarlak";
  const sonuc = siteyiOnar(eski);
  gecerli(sonuc.site);
  assert.equal(sonuc.site.pages[0].nodes.length, 2);
});

test("girdi değiştirilmiyor; nesne olmayan girdi onarılamıyor", () => {
  const s = site();
  s.tokens.radius = "yuvarlak";
  const once = JSON.stringify(s);
  siteyiOnar(s);
  assert.equal(JSON.stringify(s), once);
  assert.equal(siteyiOnar("metin"), null);
  assert.equal(siteyiOnar([site()]), null);
});

test("M64: kurtarma dosyası geri yüklemede onarılıp açılıyor", () => {
  const s = site();
  s.meta.title = 42;
  // Sıkı doğrulama eskisi gibi reddediyor...
  assert.throws(() => core.siteyiDogrula(s, ["CTA"]), (e) => e.anahtar === "importSchema");
  // ...geri yükleme onarıp açıyor ve neyi değiştirdiğini söylüyor.
  const { site: acilan, onarimlar } = core.siteyiDogrulaVeOnar(s, ["CTA"]);
  gecerli(acilan);
  assert.equal(acilan.pages[0].nodes.length, 2);
  assert.deepEqual(onarimlar, [{ yol: "meta.title", islem: "varsayilan" }]);
});

test("M64: onarılan dosyada bilinmeyen blok yine adıyla reddediliyor", () => {
  const s = site();
  s.meta.title = 42;
  s.pages[0].nodes.push({ id: "x", type: "Pricing2", props: {} });
  assert.throws(
    () => core.siteyiDogrulaVeOnar(s, ["CTA"]),
    (e) => e.anahtar === "importUnknownBlocks" && e.ayrinti === "Pricing2",
  );
});

test("M64: onarılamayan dosya şema hatasıyla reddediliyor", () => {
  assert.throws(
    () => core.siteyiDogrulaVeOnar([1, 2], ["CTA"]),
    (e) => e.anahtar === "importSchema",
  );
});

import assert from "node:assert/strict";
import test from "node:test";
import { externalizeImages } from "../lib/export-core.mjs";

/**
 * İndirilen projeyi editöre geri alma (lib/import-core.ts).
 *
 * Asıl iddia gidiş-dönüş: export'un public/images/ altına çıkardığı
 * görseller zip'ten okununca studio'daki data URI'nin AYNISI geri gelmeli.
 */
const core = await import("../.test-build/lib/import-core.js");

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
const WEBP = "UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==";

const site = (nodes, meta = {}) => ({
  id: "s1",
  version: 2,
  meta: { title: "Deneme", description: "", lang: "en", ...meta },
  tokens: {
    colors: { bg: "#fff", fg: "#000", muted: "#666", primary: "#000", primaryFg: "#fff", border: "#eee" },
    font: { heading: "inter", body: "inter" },
    scale: { h1: 65, h2: 33, h3: 21, body: 17 },
    radius: 8,
    spacing: "normal",
  },
  pages: [{ slug: "", title: "Home", nodes }],
});

/** Tek sayfalık eski biçim (sürüm 1): indirilmiş eski projelerin page.json'ı. */
const eskiSite = (nodes) => {
  const { pages, ...ust } = site(nodes);
  return { ...ust, version: 1, nodes };
};

const BLOKLAR = ["HeroSplit", "Gallery", "CTA"];

test("export'un çıkardığı görseller zip'ten aynen geri gömülüyor", () => {
  const ozgun = site(
    [
      {
        id: "h",
        type: "HeroSplit",
        props: {
          title: "Merhaba",
          image: {
            src: `data:image/webp;base64,${WEBP}`,
            alt: "kapak",
            sources: [{ w: 400, src: `data:image/png;base64,${PNG}` }],
          },
        },
      },
    ],
    { ogImage: `data:image/png;base64,${PNG}` },
  );

  // Export: görseller dosyaya, site.json'da yol.
  const { site: disari, assets } = externalizeImages(ozgun);
  assert.ok(disari.pages[0].nodes[0].props.image.src.startsWith("/images/"));

  // Zip'teki public/images/* -> "/images/*" haritası.
  const dosyalar = new Map(
    Object.entries(assets).map(([yol, b64]) => [yol.slice("public".length), b64]),
  );
  const geri = core.gorselleriGom(core.siteyiDogrula(disari, BLOKLAR), dosyalar);

  assert.deepEqual(geri.eksik, []);
  assert.equal(geri.gomulen, 3);
  assert.deepEqual(geri.site.pages, ozgun.pages);
  assert.equal(geri.site.meta.ogImage, ozgun.meta.ogImage);
});

test("yalnızca site.json verilince eksik görseller listeleniyor, site yine açılıyor", () => {
  const s = site([
    { id: "g", type: "Gallery", props: { images: [{ src: "/images/a.webp", alt: "a" }, { src: "/images/a.webp", alt: "a" }] } },
    { id: "c", type: "CTA", props: { title: "Ara", image: { src: "/demo/kepenk.svg", alt: "x" } } },
  ]);
  const geri = core.gorselleriGom(core.siteyiDogrula(s, BLOKLAR), new Map());
  assert.deepEqual(geri.eksik, ["/images/a.webp"]);
  assert.equal(geri.gomulen, 0);
  // Studio'nun kendi public/ dosyaları (/demo/…) olduğu gibi kalıyor.
  assert.equal(geri.site.pages[0].nodes[1].props.image.src, "/demo/kepenk.svg");
});

test("eski tek sayfalık page.json (sürüm 1) ana sayfası olarak açılıyor", () => {
  const nodes = [{ id: "c", type: "CTA", props: { title: "Ara" } }];
  const geri = core.siteyiDogrula(eskiSite(nodes), BLOKLAR);
  assert.equal(geri.version, 2);
  assert.deepEqual(geri.pages, [{ slug: "", title: "Home", nodes }]);
});

test("çok sayfalı sitede bilinmeyen blok hangi sayfada olursa olsun yakalanıyor", () => {
  const s = site([{ id: "c", type: "CTA", props: { title: "Ara" } }]);
  s.pages.push({ slug: "hakkimizda", title: "Hakkımızda", nodes: [{ id: "x", type: "Pricing2", props: {} }] });
  assert.throws(
    () => core.siteyiDogrula(s, BLOKLAR),
    (err) => err.anahtar === "importUnknownBlocks" && err.ayrinti === "Pricing2",
  );
});

test("bilinmeyen blok tipi adıyla reddediliyor", () => {
  const s = site([{ id: "x", type: "Pricing2", props: {} }]);
  assert.throws(
    () => core.siteyiDogrula(s, BLOKLAR),
    (err) => err.anahtar === "importUnknownBlocks" && err.ayrinti === "Pricing2",
  );
});

test("şemaya uymayan dosya okunur bir sorunla reddediliyor", () => {
  const s = site([]);
  s.meta.title = 42;
  assert.throws(
    () => core.siteyiDogrula(s, BLOKLAR),
    (err) => err.anahtar === "importSchema" && err.ayrinti.startsWith("meta.title"),
  );
});

test("M5: sınırı aşan başlık ve açıklama siteyi düşürmüyor, kesiliyor", () => {
  const s = site([]);
  s.meta.title = "x".repeat(70);
  s.meta.description = "y".repeat(200);
  s.pages[0].title = "z".repeat(61);
  const okunan = core.siteyiDogrula(s, BLOKLAR);
  assert.equal(okunan.meta.title, "x".repeat(60));
  assert.equal(okunan.meta.description.length, 160);
  assert.equal(okunan.pages[0].title.length, 60);
  // Emoji (iki UTF-16 birimi) sınırda ortadan bölünmüyor.
  s.meta.title = `${"x".repeat(59)}😀`;
  assert.equal(core.siteyiDogrula(s, BLOKLAR).meta.title, "x".repeat(59));
});

test("proje kökü: doğrudan zip ve yeniden sıkıştırılmış klasör", () => {
  assert.deepEqual(core.projeKoku(["package.json", "content/site.json"]), {
    kok: "",
    dosya: "content/site.json",
  });
  assert.deepEqual(
    core.projeKoku([
      "kepenk/node_modules/x/content/site.json",
      "kepenk/content/site.json",
      "kepenk/public/images/a.webp",
    ]),
    { kok: "kepenk/", dosya: "content/site.json" },
  );
  assert.equal(core.projeKoku(["README.md"]), null);
});

test("proje kökü: eski zip'in content/page.json'ı da bulunuyor, ikisi varsa site.json", () => {
  assert.deepEqual(core.projeKoku(["package.json", "content/page.json"]), {
    kok: "",
    dosya: "content/page.json",
  });
  assert.deepEqual(core.projeKoku(["content/page.json", "content/site.json"]), {
    kok: "",
    dosya: "content/site.json",
  });
});

test("aynı kimlikte kayıt varsa site kopya olarak açılıyor", () => {
  const s = site([]);
  assert.equal(core.kimlikVer(s, ["baska"], () => "yeni").id, "s1");
  assert.equal(core.kimlikVer(s, ["s1"], () => "yeni").id, "yeni");
});

test("M55: zip'ten yalnızca sitede geçen görseller açılıyor", () => {
  const ham = site([
    { id: "h", type: "HeroSplit", props: { image: { src: "/images/a.webp", alt: "A" } } },
    { id: "g", type: "Gallery", props: { items: [{ image: { src: "/images/b.png" } }, { image: { src: "https://x/y.png" } }] } },
  ]);
  ham.pages[0].ogImage = "/images/c.webp";
  // Görsel alanı olmayan yerdeki "/images/" dizesi görsel değil (M49).
  ham.pages[0].nodes.push({ id: "c", type: "CTA", props: { primary: { label: "Broşür", href: "/images/brosur.pdf" } } });
  const once = JSON.stringify(ham);
  assert.deepEqual([...core.kullanilanGorseller(ham)].sort(), ["/images/a.webp", "/images/b.png", "/images/c.webp"]);
  // Girdi değişmedi; boş ya da garip girdi hata vermiyor.
  assert.equal(JSON.stringify(ham), once);
  assert.equal(core.kullanilanGorseller(null).size, 0);
  assert.equal(core.kullanilanGorseller("/images/x.png").size, 0);
  // Sınırlar makul ve değiştirilemez.
  assert.ok(Object.isFrozen(core.ZIP_SINIRI));
  assert.ok(core.ZIP_SINIRI.acik >= core.ZIP_SINIRI.boyut);
});

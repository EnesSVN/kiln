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
  version: 1,
  meta: { title: "Deneme", description: "", lang: "en", ...meta },
  tokens: {
    colors: { bg: "#fff", fg: "#000", muted: "#666", primary: "#000", primaryFg: "#fff", border: "#eee" },
    font: { heading: "inter", body: "inter" },
    scale: { h1: 65, h2: 33, h3: 21, body: 17 },
    radius: 8,
    spacing: "normal",
  },
  nodes,
});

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

  // Export: görseller dosyaya, page.json'da yol.
  const { site: disari, assets } = externalizeImages(ozgun);
  assert.ok(disari.nodes[0].props.image.src.startsWith("/images/"));

  // Zip'teki public/images/* -> "/images/*" haritası.
  const dosyalar = new Map(
    Object.entries(assets).map(([yol, b64]) => [yol.slice("public".length), b64]),
  );
  const geri = core.gorselleriGom(core.siteyiDogrula(disari, BLOKLAR), dosyalar);

  assert.deepEqual(geri.eksik, []);
  assert.equal(geri.gomulen, 3);
  assert.deepEqual(geri.site.nodes, ozgun.nodes);
  assert.equal(geri.site.meta.ogImage, ozgun.meta.ogImage);
});

test("yalnızca page.json verilince eksik görseller listeleniyor, site yine açılıyor", () => {
  const s = site([
    { id: "g", type: "Gallery", props: { images: [{ src: "/images/a.webp", alt: "a" }, { src: "/images/a.webp", alt: "a" }] } },
    { id: "c", type: "CTA", props: { title: "Ara", image: { src: "/demo/kepenk.svg", alt: "x" } } },
  ]);
  const geri = core.gorselleriGom(core.siteyiDogrula(s, BLOKLAR), new Map());
  assert.deepEqual(geri.eksik, ["/images/a.webp"]);
  assert.equal(geri.gomulen, 0);
  // Studio'nun kendi public/ dosyaları (/demo/…) olduğu gibi kalıyor.
  assert.equal(geri.site.nodes[1].props.image.src, "/demo/kepenk.svg");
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
  s.meta.title = "x".repeat(61);
  assert.throws(
    () => core.siteyiDogrula(s, BLOKLAR),
    (err) => err.anahtar === "importSchema" && err.ayrinti.startsWith("meta.title"),
  );
});

test("proje kökü: doğrudan zip ve yeniden sıkıştırılmış klasör", () => {
  assert.equal(core.projeKoku(["package.json", "content/page.json"]), "");
  assert.equal(
    core.projeKoku([
      "kepenk/node_modules/x/content/page.json",
      "kepenk/content/page.json",
      "kepenk/public/images/a.webp",
    ]),
    "kepenk/",
  );
  assert.equal(core.projeKoku(["README.md"]), null);
});

test("aynı kimlikte kayıt varsa site kopya olarak açılıyor", () => {
  const s = site([]);
  assert.equal(core.kimlikVer(s, ["baska"], () => "yeni").id, "s1");
  assert.equal(core.kimlikVer(s, ["s1"], () => "yeni").id, "yeni");
});

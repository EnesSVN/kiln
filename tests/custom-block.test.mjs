import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildProjectFiles } from "../lib/export-core.mjs";
import * as bundle from "../generated/files.mjs";
import {
  customBlocksFromFiles,
  checkCustomFields,
  checkCustomBlock,
  customBlockUsage,
  deleteCustomBlock,
  writeCustomBlock,
  customRespUsage,
} from "../lib/custom-block-core.mjs";
import { validateSite } from "../.test-build/lib/import-core.js";
import { SiteSchema } from "../.test-build/lib/schema.js";

/**
 * Custom blocks: rules, writing to/deleting from the site, schema, loading
 * back and the downloaded project. Compiling in the browser and the canvas
 * are in tests/editor/custom-block.
 */

const BUILT_IN = Object.keys(bundle.BLOCK_FILES);
const fixture = JSON.parse(readFileSync(new URL("./fixtures/custom-block.json", import.meta.url), "utf8"));
const announcement = fixture.custom.find((b) => b.name === "Duyuru").source;

const block = (name, body = "", param = "{ title }: { title: string }") => `import { Reveal } from "@/lib/Reveal";
export default function ${name}(${param}) {
  ${body}
  return <section className="bg-[var(--c-bg)]"><Reveal>{title}</Reveal></section>;
}
`;

const codes = (result) => result.map((s) => s.code);

test("fikstürdeki bloklar kurallara uyuyor", () => {
  for (const { name, source } of fixture.custom) {
    const r = checkCustomBlock(source, BUILT_IN);
    assert.equal(r.name, name);
    assert.deepEqual(r.errors, [], name);
    assert.deepEqual(r.warnings, [], name);
  }
});

test("ad: export default function şart, biçimi ve yerleşik çakışması", () => {
  assert.deepEqual(codes(checkCustomBlock("export default () => null", BUILT_IN).errors), ["nameMissing"]);
  assert.deepEqual(codes(checkCustomBlock(block("kucuk"), BUILT_IN).errors), ["nameFormat"]);
  assert.deepEqual(codes(checkCustomBlock(block("About"), BUILT_IN).errors), ["nameBuiltIn"]);
  // Example code in a comment does not count as the name.
  assert.equal(checkCustomBlock(`// export default function Sahte() {}\n${block("Gercek")}`, BUILT_IN).name, "Gercek");
});

test("import listesi, use client ve tipsiz parametre hata", () => {
  const r = checkCustomBlock(`"use client";\nimport fs from "node:fs";\nimport x from "../../lib/storage";\n${block("Yasak")}`, BUILT_IN);
  assert.deepEqual(codes(r.errors).sort(), ["importForbidden", "importForbidden", "useClient"]);
  assert.equal(r.errors.find((h) => h.code === "importForbidden").line, 2);
  // Tipsiz prop: indirilen proje strict TS, derlenmez.
  assert.deepEqual(codes(checkCustomBlock(block("Tipsiz", "", "{ title }"), BUILT_IN).errors), ["typeMissing"]);
  // Parametresiz blok serbest.
  assert.deepEqual(
    checkCustomBlock(`export default function Bos() { return <section><Reveal>x</Reveal></section>; }`, BUILT_IN).errors,
    [],
  );
});

test("uyarılar: sabit renk, alt'sız ve lazy'siz görsel, Reveal yok", () => {
  const r = checkCustomBlock(
    `export default function Uyari() {
  return <section style={{ color: "#ff0000" }}><img src="/a.png" /></section>;
}`,
    BUILT_IN,
  );
  assert.deepEqual(r.errors, []);
  assert.deepEqual(codes(r.warnings).sort(), ["hardcodedColor", "imgAlt", "imgLazy", "revealMissing"]);
});

test("resp kullanımı ayrıştırılıyor; ayrıştırılamayan çağrı hata", () => {
  assert.deepEqual(customRespUsage(announcement).usage, [["padding", "p"]]);
  const r = checkCustomBlock(block("Resp", `const c = resp(props.gap, onek);`), BUILT_IN);
  assert.deepEqual(codes(r.errors), ["respFormat"]);
});

test("alan tanımı denetimi", () => {
  assert.deepEqual(checkCustomFields(undefined), []);
  assert.deepEqual(codes(checkCustomFields([])), ["fieldsNotObject"]);
  assert.deepEqual(
    codes(
      checkCustomFields({
        id: { type: "text" },
        color: { type: "color" },
        size: { type: "select" },
        list: { type: "array" },
        inner: { type: "object", objectFields: { lang: { type: "text" } } },
      }),
    ),
    ["fieldNameReserved", "fieldType", "fieldOptions", "fieldSubfields", "fieldNameReserved"],
  );
});

test("yazma: yeni blok sona, yeniden adlandırma düğümleri taşıyor", () => {
  const first = writeCustomBlock({ ...fixture, custom: undefined }, announcement);
  assert.deepEqual(first.custom.map((b) => b.name), ["Duyuru"]);

  const newSource = announcement.replace("export default function Duyuru", "export default function Haber");
  const after = writeCustomBlock(fixture, newSource, "Duyuru");
  assert.deepEqual(after.custom.map((b) => b.name), ["Haber", "SayacKutusu"], "yeri korunuyor");
  assert.equal(customBlockUsage(after, "Duyuru"), 0);
  assert.equal(customBlockUsage(after, "Haber"), customBlockUsage(fixture, "Duyuru"));
  assert.equal(customBlockUsage(fixture, "Duyuru"), 2, "fikstür değişmedi");
});

test("silme: kayıt ve bütün kullanımları gidiyor", () => {
  const after = deleteCustomBlock(fixture, "Duyuru");
  assert.deepEqual(after.custom.map((b) => b.name), ["SayacKutusu"]);
  assert.equal(customBlockUsage(after, "Duyuru"), 0);
  assert.equal(deleteCustomBlock(after, "SayacKutusu").custom, undefined);
});

test("şema: ad deseni, yerleşik ad, tekrar ve kaynak/ad uyumu", () => {
  assert.equal(SiteSchema.safeParse(fixture).success, true);
  const corrupt = (custom) => SiteSchema.safeParse({ ...fixture, custom }).success;
  assert.equal(corrupt([{ name: "About", source: block("About") }]), false);
  assert.equal(corrupt([fixture.custom[0], fixture.custom[0]]), false);
  assert.equal(corrupt([{ name: "Baska", source: announcement }]), false);
  assert.equal(corrupt([{ name: "kucuk", source: block("kucuk") }]), false);
});

test("geri yükleme: kendi blok tipi bilinen tip sayılıyor", () => {
  assert.doesNotThrow(() => validateSite(fixture, BUILT_IN));
  assert.throws(() => validateSite({ ...fixture, custom: undefined }, BUILT_IN), /Duyuru/);
});

test("geri yükleme: blocks/Custom dosyalarından custom[] geri kuruluyor", () => {
  const { files } = buildProjectFiles(fixture, bundle);
  const entries = Object.entries(files).map(([path, text]) => ({ path: `proje/${path}`, text }));
  assert.deepEqual(customBlocksFromFiles(entries), fixture.custom.slice().sort((a, b) => a.name.localeCompare(b.name)));
  // A file outside the folder, or without a name, is not taken.
  assert.deepEqual(
    customBlocksFromFiles([
      { path: "blocks/About/About.tsx", text: block("About") },
      { path: "blocks/Custom/Adsiz.tsx", text: "export default () => null" },
    ]),
    [],
  );
});

test("indirilen proje: dosyalar, kayıt defteri, site.json ve boşluk sınıfları", () => {
  const { files } = buildProjectFiles(fixture, bundle);
  assert.equal(files["blocks/Custom/Duyuru.tsx"], announcement, "kaynak olduğu gibi");
  assert.ok(files["blocks/Custom/SayacKutusu.tsx"], "kullanılmayan da yazılıyor");
  assert.match(files["blocks/index.ts"], /^import Duyuru from "\.\/Custom\/Duyuru";$/m);
  assert.match(files["blocks/index.ts"], /^ {2}SayacKutusu,$/m);
  assert.equal("custom" in JSON.parse(files["content/site.json"]), false);
  // padding {base:24, md:48} -> p-6 md:p-12 (resp usage is read from the source).
  assert.match(files["app/globals.css"], /@source inline\("[^"]*\bmd:p-12\b[^"]*"\)/);
  assert.match(files["README.md"], /\*\*Duyuru\*\* — kendi bloğun `blocks\/Custom\/Duyuru\.tsx`/);
});

test("indirilen proje: hatalı kendi bloğu ve bilinmeyen tip durduruyor", () => {
  const failed = {
    ...fixture,
    custom: [{ name: "Duyuru", source: `import fs from "node:fs";\n${announcement}` }],
  };
  assert.throws(() => buildProjectFiles(failed, bundle), /kendi bloklarında hata var[\s\S]*importForbidden/);
  assert.throws(() => buildProjectFiles({ ...fixture, custom: undefined }, bundle), /bilinmeyen blok tipi: Duyuru/);
});

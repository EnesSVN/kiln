import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildProjectFiles } from "../lib/export-core.mjs";
import * as bundle from "../generated/files.mjs";
import {
  dosyalardanOzelBloklar,
  ozelAlanlariDenetle,
  ozelBlokDenetle,
  ozelBlokKullanimi,
  ozelBlokuSil,
  ozelBlokuYaz,
  ozelRespKullanimi,
} from "../lib/ozel-blok-core.mjs";
import { siteyiDogrula } from "../.test-build/lib/import-core.js";
import { SiteSchema } from "../.test-build/lib/schema.js";

/**
 * Kendi blokların: kurallar, siteye yazma/silme, şema, geri yükleme ve
 * indirilen proje. Tarayıcıda derleme ve tuval tests/editor/ozel-blok'ta.
 */

const YERLESIK = Object.keys(bundle.BLOCK_FILES);
const fikstur = JSON.parse(readFileSync(new URL("./fixtures/ozel-blok.json", import.meta.url), "utf8"));
const duyuru = fikstur.custom.find((b) => b.name === "Duyuru").source;

const blok = (ad, govde = "", parametre = "{ title }: { title: string }") => `import { Reveal } from "@/lib/Reveal";
export default function ${ad}(${parametre}) {
  ${govde}
  return <section className="bg-[var(--c-bg)]"><Reveal>{title}</Reveal></section>;
}
`;

const kodlar = (sonuc) => sonuc.map((s) => s.kod);

test("fikstürdeki bloklar kurallara uyuyor", () => {
  for (const { name, source } of fikstur.custom) {
    const r = ozelBlokDenetle(source, YERLESIK);
    assert.equal(r.ad, name);
    assert.deepEqual(r.hatalar, [], name);
    assert.deepEqual(r.uyarilar, [], name);
  }
});

test("ad: export default function şart, biçimi ve yerleşik çakışması", () => {
  assert.deepEqual(kodlar(ozelBlokDenetle("export default () => null", YERLESIK).hatalar), ["adYok"]);
  assert.deepEqual(kodlar(ozelBlokDenetle(blok("kucuk"), YERLESIK).hatalar), ["adBicimi"]);
  assert.deepEqual(kodlar(ozelBlokDenetle(blok("About"), YERLESIK).hatalar), ["adYerlesik"]);
  // Yorumdaki örnek kod ad sayılmaz.
  assert.equal(ozelBlokDenetle(`// export default function Sahte() {}\n${blok("Gercek")}`, YERLESIK).ad, "Gercek");
});

test("import listesi, use client ve tipsiz parametre hata", () => {
  const r = ozelBlokDenetle(`"use client";\nimport fs from "node:fs";\nimport x from "../../lib/storage";\n${blok("Yasak")}`, YERLESIK);
  assert.deepEqual(kodlar(r.hatalar).sort(), ["importYasak", "importYasak", "useClient"]);
  assert.equal(r.hatalar.find((h) => h.kod === "importYasak").satir, 2);
  // Tipsiz prop: indirilen proje strict TS, derlenmez.
  assert.deepEqual(kodlar(ozelBlokDenetle(blok("Tipsiz", "", "{ title }"), YERLESIK).hatalar), ["tipYok"]);
  // Parametresiz blok serbest.
  assert.deepEqual(
    ozelBlokDenetle(`export default function Bos() { return <section><Reveal>x</Reveal></section>; }`, YERLESIK).hatalar,
    [],
  );
});

test("uyarılar: sabit renk, alt'sız ve lazy'siz görsel, Reveal yok", () => {
  const r = ozelBlokDenetle(
    `export default function Uyari() {
  return <section style={{ color: "#ff0000" }}><img src="/a.png" /></section>;
}`,
    YERLESIK,
  );
  assert.deepEqual(r.hatalar, []);
  assert.deepEqual(kodlar(r.uyarilar).sort(), ["imgAlt", "imgLazy", "revealYok", "sabitRenk"]);
});

test("resp kullanımı ayrıştırılıyor; ayrıştırılamayan çağrı hata", () => {
  assert.deepEqual(ozelRespKullanimi(duyuru).kullanim, [["padding", "p"]]);
  const r = ozelBlokDenetle(blok("Resp", `const c = resp(props.gap, onek);`), YERLESIK);
  assert.deepEqual(kodlar(r.hatalar), ["respBicimi"]);
});

test("alan tanımı denetimi", () => {
  assert.deepEqual(ozelAlanlariDenetle(undefined), []);
  assert.deepEqual(kodlar(ozelAlanlariDenetle([])), ["alanlarNesneDegil"]);
  assert.deepEqual(
    kodlar(
      ozelAlanlariDenetle({
        id: { type: "text" },
        renk: { type: "color" },
        boyut: { type: "select" },
        liste: { type: "array" },
        ic: { type: "object", objectFields: { lang: { type: "text" } } },
      }),
    ),
    ["alanAdiAyrilmis", "alanTuru", "alanSecenek", "alanAlt", "alanAdiAyrilmis"],
  );
});

test("yazma: yeni blok sona, yeniden adlandırma düğümleri taşıyor", () => {
  const ilk = ozelBlokuYaz({ ...fikstur, custom: undefined }, duyuru);
  assert.deepEqual(ilk.custom.map((b) => b.name), ["Duyuru"]);

  const yeniKaynak = duyuru.replace("export default function Duyuru", "export default function Haber");
  const sonra = ozelBlokuYaz(fikstur, yeniKaynak, "Duyuru");
  assert.deepEqual(sonra.custom.map((b) => b.name), ["Haber", "SayacKutusu"], "yeri korunuyor");
  assert.equal(ozelBlokKullanimi(sonra, "Duyuru"), 0);
  assert.equal(ozelBlokKullanimi(sonra, "Haber"), ozelBlokKullanimi(fikstur, "Duyuru"));
  assert.equal(ozelBlokKullanimi(fikstur, "Duyuru"), 2, "fikstür değişmedi");
});

test("silme: kayıt ve bütün kullanımları gidiyor", () => {
  const sonra = ozelBlokuSil(fikstur, "Duyuru");
  assert.deepEqual(sonra.custom.map((b) => b.name), ["SayacKutusu"]);
  assert.equal(ozelBlokKullanimi(sonra, "Duyuru"), 0);
  assert.equal(ozelBlokuSil(sonra, "SayacKutusu").custom, undefined);
});

test("şema: ad deseni, yerleşik ad, tekrar ve kaynak/ad uyumu", () => {
  assert.equal(SiteSchema.safeParse(fikstur).success, true);
  const bozuk = (custom) => SiteSchema.safeParse({ ...fikstur, custom }).success;
  assert.equal(bozuk([{ name: "About", source: blok("About") }]), false);
  assert.equal(bozuk([fikstur.custom[0], fikstur.custom[0]]), false);
  assert.equal(bozuk([{ name: "Baska", source: duyuru }]), false);
  assert.equal(bozuk([{ name: "kucuk", source: blok("kucuk") }]), false);
});

test("geri yükleme: kendi blok tipi bilinen tip sayılıyor", () => {
  assert.doesNotThrow(() => siteyiDogrula(fikstur, YERLESIK));
  assert.throws(() => siteyiDogrula({ ...fikstur, custom: undefined }, YERLESIK), /Duyuru/);
});

test("geri yükleme: blocks/Custom dosyalarından custom[] geri kuruluyor", () => {
  const { files } = buildProjectFiles(fikstur, bundle);
  const dosyalar = Object.entries(files).map(([yol, metin]) => ({ yol: `proje/${yol}`, metin }));
  assert.deepEqual(dosyalardanOzelBloklar(dosyalar), fikstur.custom.slice().sort((a, b) => a.name.localeCompare(b.name)));
  // Klasör dışındaki ya da adsız dosya alınmıyor.
  assert.deepEqual(
    dosyalardanOzelBloklar([
      { yol: "blocks/About/About.tsx", metin: blok("About") },
      { yol: "blocks/Custom/Adsiz.tsx", metin: "export default () => null" },
    ]),
    [],
  );
});

test("indirilen proje: dosyalar, kayıt defteri, site.json ve boşluk sınıfları", () => {
  const { files } = buildProjectFiles(fikstur, bundle);
  assert.equal(files["blocks/Custom/Duyuru.tsx"], duyuru, "kaynak olduğu gibi");
  assert.ok(files["blocks/Custom/SayacKutusu.tsx"], "kullanılmayan da yazılıyor");
  assert.match(files["blocks/index.ts"], /^import Duyuru from "\.\/Custom\/Duyuru";$/m);
  assert.match(files["blocks/index.ts"], /^ {2}SayacKutusu,$/m);
  assert.equal("custom" in JSON.parse(files["content/site.json"]), false);
  // padding {base:24, md:48} -> p-6 md:p-12 (resp kullanımı kaynaktan okunuyor).
  assert.match(files["app/globals.css"], /@source inline\("[^"]*\bmd:p-12\b[^"]*"\)/);
  assert.match(files["README.md"], /\*\*Duyuru\*\* — kendi bloğun `blocks\/Custom\/Duyuru\.tsx`/);
});

test("indirilen proje: hatalı kendi bloğu ve bilinmeyen tip durduruyor", () => {
  const hatali = {
    ...fikstur,
    custom: [{ name: "Duyuru", source: `import fs from "node:fs";\n${duyuru}` }],
  };
  assert.throws(() => buildProjectFiles(hatali, bundle), /kendi bloklarında hata var[\s\S]*importYasak/);
  assert.throws(() => buildProjectFiles({ ...fikstur, custom: undefined }, bundle), /bilinmeyen blok tipi: Duyuru/);
});

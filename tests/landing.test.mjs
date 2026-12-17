import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * M17: Tanıtım sayfasındaki GitHub bağlantıları projenin kendi deposuna
 * gidiyor. Depo adresi README'deki CI rozetinden okunuyor: depo taşınırsa
 * rozetle birlikte bu bağlantıların da güncellenmesi gerektiğini test söyler.
 */
const oku = (yol) => readFileSync(new URL(yol, import.meta.url), "utf8");
const depo = oku("../README.md").match(/https:\/\/github\.com\/[^/\s)]+\/[^/\s)]+(?=\/actions)/)?.[0];

test("M17: tanıtım sayfasının GitHub bağlantıları projenin deposuna gidiyor", () => {
  assert.ok(depo, "README'de depo adresi bulunamadı");
  for (const dosya of ["../data/landing.json", "../data/landing-tr.json"]) {
    const adresler = oku(dosya).match(/https:\/\/github\.com\/[^"]*/g) ?? [];
    assert.ok(adresler.length > 0, `${dosya}: GitHub bağlantısı yok`);
    for (const a of adresler) assert.ok(a === depo || a.startsWith(`${depo}/`), `${dosya}: ${a} ≠ ${depo}`);
  }
});

const json = (yol) => JSON.parse(oku(yol));

test("M89 (D25): Türkçe tanıtım verisi İngilizcesiyle aynı yapıda", () => {
  // data/landing-tr.json uygulamada açılmıyor; Türkçe dışa aktarma ve test
  // örneği. Elle eşitleniyor, bu test ayrıldığında söylüyor.
  const yapi = (s) => ({
    tema: s.tokens,
    sayfalar: s.pages.map((p) => [p.slug, p.nodes.map((n) => `${n.id}:${n.type}`)]),
  });
  const en = json("../data/landing.json");
  const tr = json("../data/landing-tr.json");
  assert.equal(en.meta.lang, "en");
  assert.equal(tr.meta.lang, "tr");
  assert.deepEqual(yapi(tr), yapi(en));
});

test("M89 (D13): tanıtımdaki demo açıklamaları blok sayısını doğru söylüyor", () => {
  const SAYI = {
    en: { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 },
    tr: { iki: 2, "üç": 3, "dört": 4, "beş": 5, "altı": 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, "on bir": 11, "on iki": 12 },
  };
  let denetlenen = 0;
  for (const dosya of ["../data/landing.json", "../data/landing-tr.json"]) {
    const site = json(dosya);
    const sozluk = SAYI[site.meta.lang];
    const kalip = new RegExp(`\\b(${Object.keys(sozluk).sort((a, b) => b.length - a.length).join("|")}) (blocks|blok)\\b`, "i");
    const demolar = site.pages.flatMap((p) => p.nodes).find((n) => n.id === "demolar");
    for (const kart of demolar.props.items) {
      const m = kalip.exec(kart.text);
      if (!m) continue;
      const demo = json(`../data/demos/${kart.href.split("/").pop()}.json`);
      const gercek = demo.pages.reduce((n, p) => n + p.nodes.length, 0);
      assert.equal(sozluk[m[1].toLowerCase()], gercek, `${dosya}: ${kart.title} "${m[0]}"`);
      denetlenen++;
    }
  }
  assert.ok(denetlenen > 0, "blok sayısı söyleyen açıklama bulunamadı");
});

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

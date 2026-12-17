import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fallbackList, fallbackStack, SYSTEM_STACK } from "../lib/font-catalog.mjs";

/**
 * İndirilen sitede kalan küçük açıklar (adım 26): bağlantı adresi,
 * yazı metninde ayraçlı adres ve uzun metin, olmayan takvim günü,
 * site haritasında build tarihi, prototipten gelen font adı.
 */
const { parseInline, safeHref } = await import("../.test-build/lib/rich-text.js");
const { takvimdeVarMi } = await import("../.test-build/lib/schema.js");

test("M51: ters bölü ya da sekme taşıyan site içi adres başka siteye gidemiyor", () => {
  for (const kotu of ["/\\evil.com", "/\t/evil.com", "/\n/evil.com", "https://x.dev/a\\b"]) {
    assert.equal(safeHref(kotu), null, JSON.stringify(kotu));
  }
  assert.equal(safeHref("/hakkinda"), "/hakkinda");
});

test("M51: ayraç taşıyan adres kesilmiyor", () => {
  assert.deepEqual(parseInline("[Kiln](https://tr.wikipedia.org/wiki/Kiln_(fırın)) bak"), [
    { type: "link", href: "https://tr.wikipedia.org/wiki/Kiln_(fırın)", children: [{ type: "text", text: "Kiln" }] },
    { type: "text", text: " bak" },
  ]);
});

test("M51: uzun düz metin tek parça ve hızlı", () => {
  const uzun = "a".repeat(200_000) + " [x](/y)";
  const bas = performance.now();
  const sonuc = parseInline(uzun);
  assert.ok(performance.now() - bas < 500, "200 bin harf yarım saniyeyi geçmemeli");
  assert.equal(sonuc.length, 2);
  assert.equal(sonuc[0].text.length, 200_001);
});

test("M40: takvimde olmayan gün kabul edilmiyor", () => {
  for (const kotu of ["2026-02-31", "2026-04-31", "2025-02-29", "2026-00-10"]) {
    assert.equal(takvimdeVarMi(kotu), false, kotu);
  }
  for (const iyi of ["2024-02-29", "2026-12-31", "2026-01-01"]) assert.equal(takvimdeVarMi(iyi), true, iyi);
});

test("M40: site haritası yazı olmayan sayfaya build tarihi yazmıyor", () => {
  for (const yol of ["template/app/sitemap.ts.tpl", "template/astro/src/pages/sitemap.xml.ts.tpl"]) {
    const metin = readFileSync(new URL(`../${yol}`, import.meta.url), "utf8");
    assert.doesNotMatch(metin, /new Date\(\)/, yol);
    assert.match(metin, /page\.post \?/, yol);
  }
});

test("M48: prototipten gelen ad katalog fontu sanılmıyor", () => {
  for (const ad of ["constructor", "toString", "__proto__"]) {
    assert.equal(fallbackStack(ad), SYSTEM_STACK, ad);
    assert.ok(Array.isArray(fallbackList(ad)), ad);
  }
});

import assert from "node:assert/strict";
import test, { afterEach, beforeEach } from "node:test";

/**
 * Sürüm geçmişi (lib/storage.ts): kayıt bir hâlin üzerine yazarken, son
 * sürümden bu yana on dakika geçtiyse üzerine yazılan hâl geçmişe giriyor.
 * Saat elle ilerletiliyor; depo storage.test.mjs'deki gibi taklit.
 */

class SahteDepo {
  constructor() {
    this.map = new Map();
    this.kota = Infinity;
  }
  getItem(k) {
    return this.map.has(k) ? this.map.get(k) : null;
  }
  setItem(k, v) {
    const s = String(v);
    if (s.length > this.kota) {
      const e = new Error("quota");
      e.name = "QuotaExceededError";
      throw Object.assign(e, { code: 22 });
    }
    this.map.set(k, s);
  }
  removeItem(k) {
    this.map.delete(k);
  }
  get length() {
    return this.map.size;
  }
  key(i) {
    return [...this.map.keys()][i] ?? null;
  }
}

const DAKIKA = 60 * 1000;
const asilNow = Date.now;
let saat;
let depo;
let storage;

beforeEach(async () => {
  depo = new SahteDepo();
  globalThis.window = { localStorage: depo };
  globalThis.crypto ??= { randomUUID: () => "uuid-" + Math.random().toString(16).slice(2) };
  saat = new Date(2026, 11, 15, 9, 0).getTime();
  Date.now = () => saat;
  storage = await import(`../.test-build/lib/storage.js?t=${Math.random()}`);
});

afterEach(() => {
  Date.now = asilNow;
});

const site = (baslik, bloklar = 0) => ({
  id: "s1",
  version: 2,
  meta: { title: baslik, description: "d", lang: "tr" },
  tokens: {
    colors: { bg: "#fff", fg: "#000", muted: "#666", primary: "#000", primaryFg: "#fff", border: "#eee" },
    font: { heading: "inter", body: "inter" },
    scale: { h1: 65, h2: 33, h3: 21, body: 17 },
    radius: 8,
    spacing: "normal",
  },
  pages: [
    {
      slug: "",
      title: "Ana sayfa",
      nodes: Array.from({ length: bloklar }, (_, i) => ({ id: `b${i}`, type: "CTA", props: { title: `B${i}` } })),
    },
  ],
});

const kaydet = (baslik, dakika = 1, bloklar = 0) => {
  saat += dakika * DAKIKA;
  assert.deepEqual(storage.saveSite(site(baslik, bloklar)), { ok: true });
};

test("ilk kayıt sürüm almıyor; ikinci kayıt ilk hâli saklıyor, zamanı o hâlin kaydedildiği an", () => {
  kaydet("A");
  const ilk = saat;
  assert.deepEqual(storage.surumleriListele("s1"), []);
  kaydet("B");
  const l = storage.surumleriListele("s1");
  assert.equal(l.length, 1);
  assert.equal(l[0].baslik, "A");
  assert.equal(l[0].zaman, ilk);
  assert.equal(l[0].tur, "oto");
});

test("on dakika dolmadan yeni otomatik sürüm yok; dolunca üzerine yazılan hâl giriyor", () => {
  kaydet("A");
  kaydet("B");
  kaydet("C", 3);
  kaydet("D", 3);
  assert.deepEqual(
    storage.surumleriListele("s1").map((s) => s.baslik),
    ["A"],
  );
  kaydet("E", 5);
  assert.deepEqual(
    storage.surumleriListele("s1").map((s) => s.baslik),
    ["D", "A"],
  );
});

test("ertesi gün düzenlemeye başlanınca dünkü son hâl saklanıyor", () => {
  kaydet("A");
  kaydet("B");
  kaydet("dunku son", 30);
  const dun = saat;
  kaydet("bugun", 24 * 60);
  const l = storage.surumleriListele("s1");
  assert.equal(l[0].baslik, "dunku son");
  assert.equal(l[0].zaman, dun);
});

test("değişmeyen kayıt sürüm eklemiyor", () => {
  kaydet("A");
  kaydet("A", 20);
  assert.deepEqual(storage.surumleriListele("s1"), []);
});

test("sürüme dönüş: site o hâline dönüyor, kimliği aynı; özet sayfa ve blok sayıyor", () => {
  kaydet("A", 1, 3);
  kaydet("B", 1, 1);
  const [surum] = storage.surumleriListele("s1");
  assert.equal(surum.sayfa, 1);
  assert.equal(surum.blok, 3);
  const geri = storage.surumSitesi("s1", surum.zaman);
  assert.equal(geri.id, "s1");
  assert.equal(geri.meta.title, "A");
  assert.equal(geri.pages[0].nodes.length, 3);
  assert.equal(storage.surumSitesi("s1", 1), null);
});

test("adlı sürüm ve dönüş öncesi sürüm şu anki kayıtlı hâli saklıyor; hemen ardından otomatik sürüm eklenmiyor", () => {
  kaydet("A");
  assert.equal(storage.surumAl("s1", "adli", "  Teklif öncesi  "), true);
  assert.equal(storage.surumAl("s1", "donus"), true);
  kaydet("B", 1);
  const l = storage.surumleriListele("s1");
  assert.deepEqual(
    l.map((s) => [s.tur, s.ad, s.baslik]),
    [
      ["donus", undefined, "A"],
      ["adli", "Teklif öncesi", "A"],
    ],
  );
  // Aynı anda alınan iki sürümün zamanı ayrı: zaman sürümün kimliği.
  assert.notEqual(l[0].zaman, l[1].zaman);
  assert.equal(storage.surumAl("yok", "adli"), false);
});

test("sınır aşılınca önce aynı günün fazlası gidiyor; her günün bir hâli ve adlı sürümler kalıyor", () => {
  const gun = 24 * 60 * DAKIKA;
  const t0 = new Date(2026, 11, 1, 9, 0).getTime();
  const surumler = [];
  // Beş gün önce bir adlı sürüm, dört gün önce tek sürüm, bugün 40 sürüm.
  surumler.push({ zaman: t0, tur: "adli" });
  surumler.push({ zaman: t0 + gun, tur: "oto" });
  for (let i = 0; i < 40; i++) surumler.push({ zaman: t0 + 5 * gun + i * 11 * DAKIKA, tur: "oto" });
  const kalan = storage.gecmisiSeyrelt(surumler, 30);
  assert.equal(kalan.length, 30);
  assert.ok(kalan.some((s) => s.zaman === t0), "adlı sürüm kaldı");
  assert.ok(kalan.some((s) => s.zaman === t0 + gun), "tek günün sürümü kaldı");
  // Bugünün en yeni sürümleri kalıyor, en eskileri gidiyor.
  assert.equal(kalan[0].zaman, t0 + 5 * gun + 39 * 11 * DAKIKA);
  assert.ok(!kalan.some((s) => s.zaman === t0 + 5 * gun));
});

test("geçmiş kotaya takılınca site yine kaydediliyor, geçmiş en eskiden kırpılıyor", () => {
  kaydet("A", 1, 50);
  for (let i = 0; i < 6; i++) kaydet(`S${i}`, 11, 50);
  const once = storage.surumleriListele("s1").length;
  assert.ok(once >= 6);
  // Geçmiş anahtarı artık sığmıyor ama tek site sığıyor.
  depo.kota = depo.getItem("kiln:sites").length * 3;
  kaydet("son", 11, 50);
  assert.equal(storage.loadSite()?.meta.title, "son");
  const sonra = storage.surumleriListele("s1");
  assert.ok(sonra.length < once + 1 && sonra.length > 0, `${sonra.length}`);
  assert.equal(sonra[0].baslik, "S5");
});

test("site silinince geçmişi de siliniyor; sürüm tek tek silinebiliyor", () => {
  kaydet("A");
  kaydet("B", 11);
  kaydet("C", 11);
  const [ilk] = storage.surumleriListele("s1");
  storage.surumSil("s1", ilk.zaman);
  assert.deepEqual(
    storage.surumleriListele("s1").map((s) => s.baslik),
    ["A"],
  );
  storage.deleteSite("s1");
  assert.deepEqual(storage.surumleriListele("s1"), []);
  assert.ok(![...depo.map.keys()].some((k) => k.includes("s1")));
});

test("okunamayan geçmiş kaydı engellemiyor", () => {
  depo.setItem("kiln:gecmis:s1", "{bozuk");
  kaydet("A");
  kaydet("B", 11);
  assert.equal(storage.loadSite()?.meta.title, "B");
  assert.deepEqual(
    storage.surumleriListele("s1").map((s) => s.baslik),
    ["A"],
  );
});

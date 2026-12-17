import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

/**
 * storage.ts tarayıcı API'sine bağlı. Gerçek bir localStorage taklidi kurup
 * modülü ondan sonra import ediyoruz — modül yüklenirken window'a bakıyor.
 *
 * Buradaki asıl hedef GEÇİŞ (migration): v1'de kayıtlar site BAŞLIĞIYLA
 * anahtarlıydı, v2'de id ile. Geçiş bir kez çalışıyor ve yanlış çalışırsa
 * kullanıcının kayıtlı siteleri görünmez oluyor.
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

let depo;
let storage;

beforeEach(async () => {
  depo = new SahteDepo();
  globalThis.window = { localStorage: depo };
  globalThis.crypto ??= { randomUUID: () => "uuid-" + Math.random().toString(16).slice(2) };
  // DOMException Node'da global; kota testinde kullanılıyor.
  storage = await import(`../.test-build/lib/storage.js?t=${Math.random()}`);
});

const site = (id, baslik) => ({
  id,
  version: 1,
  meta: { title: baslik, description: "d", lang: "tr" },
  tokens: {
    colors: { bg: "#fff", fg: "#000", muted: "#666", primary: "#000", primaryFg: "#fff", border: "#eee" },
    font: { heading: "inter", body: "inter" },
    scale: { h1: 65, h2: 33, h3: 21, body: 17 },
    radius: 8,
    spacing: "normal",
  },
  nodes: [],
});

test("kaydedilen site geri okunuyor", () => {
  const s = site("a1", "Deneme");
  assert.deepEqual(storage.saveSite(s), { ok: true });
  assert.equal(storage.loadSite()?.id, "a1");
});

test("listSites id ve başlık veriyor", () => {
  storage.saveSite(site("a1", "Bir"));
  storage.saveSite(site("a2", "İki"));
  const liste = storage.listSites().sort((x, y) => x.id.localeCompare(y.id));
  assert.deepEqual(liste, [
    { id: "a1", title: "Bir" },
    { id: "a2", title: "İki" },
  ]);
});

test("başlıksız kayıt boş başlıkla dönüyor — çeviriyi çağıran yapar", () => {
  // "Adsız site" burada üretiliyordu; depo katmanı arayüz dilini bilmiyor.
  depo.map.set("kiln:schema", "2");
  depo.map.set("kiln:sites", JSON.stringify({ x: { id: "x", meta: {} } }));
  assert.deepEqual(storage.listSites(), [{ id: "x", title: "" }]);
});

test("GEÇİŞ: başlıkla anahtarlı eski kayıtlar id'ye taşınıyor", () => {
  // v1 düzeni: anahtar = başlık, site.id yok
  depo.map.set(
    "kiln:sites",
    JSON.stringify({ "Eski Site": { meta: { title: "Eski Site" }, nodes: [] } }),
  );
  depo.map.set("kiln:current", "Eski Site");

  const liste = storage.listSites();
  assert.equal(liste.length, 1);
  assert.notEqual(liste[0].id, "Eski Site", "anahtar artık başlık değil");
  assert.equal(liste[0].title, "Eski Site", "başlık korunmuş");
  assert.equal(depo.getItem("kiln:schema"), "2", "şema sürümü işaretlendi");
  assert.equal(depo.getItem("kiln:current"), liste[0].id, "geçerli kayıt yeni id'ye çevrildi");
});

test("GEÇİŞ bir kez çalışır, ikinci okumada veri bozulmaz", () => {
  depo.map.set("kiln:sites", JSON.stringify({ "Eski": { meta: { title: "Eski" }, nodes: [] } }));
  const ilk = storage.listSites();
  const ikinci = storage.listSites();
  assert.deepEqual(ilk, ikinci);
});

test("bozuk JSON kullanıcıyı kilitlemiyor", () => {
  depo.map.set("kiln:sites", "{bu json değil");
  assert.deepEqual(storage.listSites(), []);
  assert.equal(storage.loadSite(), null);
});

test("şemadan geçmeyen kayıt null dönüyor ama SESSİZ düşmüyor", () => {
  depo.map.set("kiln:schema", "2");
  depo.map.set("kiln:sites", JSON.stringify({ k: { id: "k", nodes: "dizi değil" } }));
  depo.map.set("kiln:current", "k");
  assert.equal(storage.loadSite(), null);
  // Sessizce düşüyordu: kullanıcı sayfasını kaybettiğini sanıyordu, oysa
  // bayt hâlâ depodaydı. Ham veri geri dönüyor ki indirilebilsin.
  const bozuk = storage.bozukKayit();
  assert.ok(bozuk, "bozuk kayıt bildirilmeli");
  assert.equal(bozuk.ham.id, "k");
  assert.ok(bozuk.sorunlar.length > 0, "gerekçe olmalı");
});

test("sağlam kayıt okunduğunda bozukKayit() temizleniyor", () => {
  depo.map.set("kiln:schema", "2");
  storage.saveSite(site("a1", "Deneme"));
  assert.ok(storage.loadSite());
  assert.equal(storage.bozukKayit(), null);
});

test("kota dolunca ok:false ve çeviri anahtarı dönüyor", () => {
  depo.kota = 10;
  const sonuc = storage.saveSite(site("a1", "Deneme"));
  assert.equal(sonuc.ok, false);
  // Metin değil anahtar: mesaj sabit Türkçeydi, İngilizce arayüzde de
  // Türkçe çıkıyordu. Çeviri çağıranın işi.
  assert.equal(sonuc.hata.anahtar, "storageQuota");
  assert.match(sonuc.hata.veri.mb, /^\d+\.\d$/);
});

test("dil tercihi ayrı anahtarda tutuluyor", () => {
  storage.saveLang("tr");
  assert.equal(storage.loadLang(), "tr");
  assert.equal(depo.getItem("kiln:sites"), null, "dil site verisine karışmıyor");
});

/* ----------------------------------------- M36, M29: bozuk kayıt kurtarma */

const yedekler = () => [...depo.map.keys()].filter((k) => k.startsWith("kiln:sites:bozuk:"));

test("M36: okunamayan depo açılışta bildiriliyor, ham metni indirilebiliyor", () => {
  depo.map.set("kiln:schema", "2");
  depo.map.set("kiln:sites", "{bu json değil");
  assert.equal(storage.loadSite(), null);
  const bozuk = storage.bozukKayit();
  assert.equal(bozuk?.tur, "depo");
  assert.equal(bozuk.ham, "{bu json değil");
});

test("M36: okunamayan depo üzerine yazılmadan önce yedekleniyor", () => {
  depo.map.set("kiln:schema", "2");
  depo.map.set("kiln:sites", '{"a1": {"id": "a1", "meta"');
  assert.deepEqual(storage.saveSite(site("b2", "Yeni")), { ok: true });
  const liste = yedekler();
  assert.equal(liste.length, 1, "bozuk depo yedeklenmeli");
  assert.equal(depo.getItem(liste[0]), '{"a1": {"id": "a1", "meta"');
  assert.equal(storage.loadSite()?.id, "b2");
  // İkinci kayıt yeni yedek açmıyor: depo artık sağlam.
  storage.saveSite(site("b2", "Yeni 2"));
  assert.equal(yedekler().length, 1);
});

test("M36: yedeklenemeyen bozuk depo EZİLMİYOR, kayıt hata anahtarıyla dönüyor", () => {
  depo.map.set("kiln:schema", "2");
  const bozukMetin = `{${"x".repeat(2000)}`;
  depo.map.set("kiln:sites", bozukMetin);
  // Site sığıyor, bozuk metnin yedeği sığmıyor.
  depo.kota = 1500;
  const sonuc = storage.saveSite(site("b2", "Yeni"));
  assert.deepEqual(sonuc, { ok: false, hata: { anahtar: "storageCorrupt" } });
  assert.equal(depo.getItem("kiln:sites"), bozukMetin);
});

test("M36: ilk açılış geçişi okunamayan depoyu boş haritayla ezmiyor", () => {
  depo.map.set("kiln:sites", "{bozuk");
  storage.listSites();
  assert.equal(depo.getItem("kiln:sites"), "{bozuk");
  assert.equal(depo.getItem("kiln:schema"), "2");
});

test("M29: menüden açılan bozuk site de bozukKayit() ile bildiriliyor", () => {
  depo.map.set("kiln:schema", "2");
  storage.saveSite(site("a1", "Sağlam"));
  const hepsi = JSON.parse(depo.getItem("kiln:sites"));
  hepsi.k = { id: "k", version: 2, meta: { title: 42 }, pages: [] };
  depo.map.set("kiln:sites", JSON.stringify(hepsi));
  assert.equal(storage.openSite("k"), null);
  const bozuk = storage.bozukKayit();
  assert.equal(bozuk?.tur, "site");
  assert.equal(bozuk.id, "k");
  assert.ok(bozuk.sorunlar.some((x) => x.startsWith("meta.title")));
  // Sağlam site açılınca bilgi temizleniyor.
  assert.ok(storage.openSite("a1"));
  assert.equal(storage.bozukKayit(), null);
});

/* ------------------------------------------------- M70, M67 */

test("M70: depo erişimi hata fırlatınca (çerezler kapalı) çökmüyor, kayıt söylüyor", async () => {
  globalThis.window = {
    get localStorage() {
      throw new DOMException("kapalı", "SecurityError");
    },
  };
  const kapali = await import(`../.test-build/lib/storage.js?t=${Math.random()}`);
  assert.equal(kapali.loadSite(), null);
  assert.deepEqual(kapali.listSites(), []);
  assert.equal(kapali.openSite("x"), null);
  assert.deepEqual(kapali.saveSite(site("a1", "Deneme")), { ok: false, hata: { anahtar: "storageDenied" } });
});

test("M67: siteDegistiMi yalnızca o sitenin kaydına bakıyor", () => {
  const a = { id: "a", meta: { title: "A" } };
  const b = { id: "b", meta: { title: "B" } };
  const once = JSON.stringify({ a, b });
  assert.equal(storage.siteDegistiMi("a", once, JSON.stringify({ a, b: { ...b, meta: { title: "B2" } } })), false);
  assert.equal(storage.siteDegistiMi("a", once, JSON.stringify({ a: { ...a, meta: { title: "A2" } }, b })), true);
  assert.equal(storage.siteDegistiMi("a", once, JSON.stringify({ b })), true, "silinmesi de değişiklik");
  assert.equal(storage.siteDegistiMi("a", once, "{bozuk"), true, "okunamayan değer ihtiyatla değişti sayılır");
});

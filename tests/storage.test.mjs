import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

/**
 * storage.ts depends on a browser API. We set up a real localStorage fake
 * and import the module after it — the module looks at window when it
 * loads.
 *
 * The real target here is the MIGRATION: in v1 records were keyed by the
 * site TITLE, in v2 by id. The migration runs once, and if it runs wrong,
 * the user's saved sites disappear.
 */

class FakeStorage {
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

let store;
let storage;

beforeEach(async () => {
  store = new FakeStorage();
  globalThis.window = { localStorage: store };
  globalThis.crypto ??= { randomUUID: () => "uuid-" + Math.random().toString(16).slice(2) };
  // DOMException is global in Node; used in the quota test.
  storage = await import(`../.test-build/lib/storage.js?t=${Math.random()}`);
});

const site = (id, title) => ({
  id,
  version: 1,
  meta: { title: title, description: "d", lang: "tr" },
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
  const list = storage.listSites().sort((x, y) => x.id.localeCompare(y.id));
  assert.deepEqual(list, [
    { id: "a1", title: "Bir" },
    { id: "a2", title: "İki" },
  ]);
});

test("başlıksız kayıt boş başlıkla dönüyor — çeviriyi çağıran yapar", () => {
  // "Untitled site" used to be produced here; the storage layer does not know the interface language.
  store.map.set("kiln:schema", "2");
  store.map.set("kiln:sites", JSON.stringify({ x: { id: "x", meta: {} } }));
  assert.deepEqual(storage.listSites(), [{ id: "x", title: "" }]);
});

test("GEÇİŞ: başlıkla anahtarlı eski kayıtlar id'ye taşınıyor", () => {
  // v1 layout: key = title, no site.id
  store.map.set(
    "kiln:sites",
    JSON.stringify({ "Eski Site": { meta: { title: "Eski Site" }, nodes: [] } }),
  );
  store.map.set("kiln:current", "Eski Site");

  const list = storage.listSites();
  assert.equal(list.length, 1);
  assert.notEqual(list[0].id, "Eski Site", "anahtar artık başlık değil");
  assert.equal(list[0].title, "Eski Site", "başlık korunmuş");
  assert.equal(store.getItem("kiln:schema"), "2", "şema sürümü işaretlendi");
  assert.equal(store.getItem("kiln:current"), list[0].id, "geçerli kayıt yeni id'ye çevrildi");
});

test("GEÇİŞ bir kez çalışır, ikinci okumada veri bozulmaz", () => {
  store.map.set("kiln:sites", JSON.stringify({ "Eski": { meta: { title: "Eski" }, nodes: [] } }));
  const first = storage.listSites();
  const second = storage.listSites();
  assert.deepEqual(first, second);
});

test("bozuk JSON kullanıcıyı kilitlemiyor", () => {
  store.map.set("kiln:sites", "{bu json değil");
  assert.deepEqual(storage.listSites(), []);
  assert.equal(storage.loadSite(), null);
});

test("şemadan geçmeyen kayıt null dönüyor ama SESSİZ düşmüyor", () => {
  store.map.set("kiln:schema", "2");
  store.map.set("kiln:sites", JSON.stringify({ k: { id: "k", nodes: "dizi değil" } }));
  store.map.set("kiln:current", "k");
  assert.equal(storage.loadSite(), null);
  // It used to fail silently: the user thought they had lost their page,
  // while the bytes were still in storage. The raw data comes back so it can
  // be downloaded.
  const corrupt = storage.corruptRecord();
  assert.ok(corrupt, "bozuk kayıt bildirilmeli");
  assert.equal(corrupt.raw.id, "k");
  assert.ok(corrupt.issues.length > 0, "gerekçe olmalı");
});

test("sağlam kayıt okunduğunda bozukKayit() temizleniyor", () => {
  store.map.set("kiln:schema", "2");
  storage.saveSite(site("a1", "Deneme"));
  assert.ok(storage.loadSite());
  assert.equal(storage.corruptRecord(), null);
});

test("kota dolunca ok:false ve çeviri anahtarı dönüyor", () => {
  store.kota = 10;
  const result = storage.saveSite(site("a1", "Deneme"));
  assert.equal(result.ok, false);
  // A key, not text: the message was hard-coded in Turkish and came out
  // Turkish in the English interface too. Translating is the caller's job.
  assert.equal(result.error.key, "storageQuota");
  assert.match(result.error.data.mb, /^\d+\.\d$/);
});

test("dil tercihi ayrı anahtarda tutuluyor", () => {
  storage.saveLang("tr");
  assert.equal(storage.loadLang(), "tr");
  assert.equal(store.getItem("kiln:sites"), null, "dil site verisine karışmıyor");
});

/* ----------------------------------------- M36, M29: recovering a broken record */

const backups = () => [...store.map.keys()].filter((k) => k.startsWith("kiln:sites:bozuk:"));

test("M36: okunamayan depo açılışta bildiriliyor, ham metni indirilebiliyor", () => {
  store.map.set("kiln:schema", "2");
  store.map.set("kiln:sites", "{bu json değil");
  assert.equal(storage.loadSite(), null);
  const corrupt = storage.corruptRecord();
  assert.equal(corrupt?.kind, "store");
  assert.equal(corrupt.raw, "{bu json değil");
});

test("M36: okunamayan depo üzerine yazılmadan önce yedekleniyor", () => {
  store.map.set("kiln:schema", "2");
  store.map.set("kiln:sites", '{"a1": {"id": "a1", "meta"');
  assert.deepEqual(storage.saveSite(site("b2", "Yeni")), { ok: true });
  const list = backups();
  assert.equal(list.length, 1, "bozuk depo yedeklenmeli");
  assert.equal(store.getItem(list[0]), '{"a1": {"id": "a1", "meta"');
  assert.equal(storage.loadSite()?.id, "b2");
  // The second save opens no new backup: storage is sound now.
  storage.saveSite(site("b2", "Yeni 2"));
  assert.equal(backups().length, 1);
});

test("M36: yedeklenemeyen bozuk depo EZİLMİYOR, kayıt hata anahtarıyla dönüyor", () => {
  store.map.set("kiln:schema", "2");
  const corruptText = `{${"x".repeat(2000)}`;
  store.map.set("kiln:sites", corruptText);
  // The site fits, the backup of the broken text does not.
  store.kota = 1500;
  const result = storage.saveSite(site("b2", "Yeni"));
  assert.deepEqual(result, { ok: false, error: { key: "storageCorrupt" } });
  assert.equal(store.getItem("kiln:sites"), corruptText);
});

test("M36: ilk açılış geçişi okunamayan depoyu boş haritayla ezmiyor", () => {
  store.map.set("kiln:sites", "{bozuk");
  storage.listSites();
  assert.equal(store.getItem("kiln:sites"), "{bozuk");
  assert.equal(store.getItem("kiln:schema"), "2");
});

test("M29: menüden açılan bozuk site de bozukKayit() ile bildiriliyor", () => {
  store.map.set("kiln:schema", "2");
  storage.saveSite(site("a1", "Sağlam"));
  const all = JSON.parse(store.getItem("kiln:sites"));
  all.k = { id: "k", version: 2, meta: { title: 42 }, pages: [] };
  store.map.set("kiln:sites", JSON.stringify(all));
  assert.equal(storage.openSite("k"), null);
  const corrupt = storage.corruptRecord();
  assert.equal(corrupt?.kind, "site");
  assert.equal(corrupt.id, "k");
  assert.ok(corrupt.issues.some((x) => x.startsWith("meta.title")));
  // When a sound site opens, the info is cleared.
  assert.ok(storage.openSite("a1"));
  assert.equal(storage.corruptRecord(), null);
});

/* ------------------------------------------------- M70, M67 */

test("M70: depo erişimi hata fırlatınca (çerezler kapalı) çökmüyor, kayıt söylüyor", async () => {
  globalThis.window = {
    get localStorage() {
      throw new DOMException("kapalı", "SecurityError");
    },
  };
  const closed = await import(`../.test-build/lib/storage.js?t=${Math.random()}`);
  assert.equal(closed.loadSite(), null);
  assert.deepEqual(closed.listSites(), []);
  assert.equal(closed.openSite("x"), null);
  assert.deepEqual(closed.saveSite(site("a1", "Deneme")), { ok: false, error: { key: "storageDenied" } });
});

test("M67: siteDegistiMi yalnızca o sitenin kaydına bakıyor", () => {
  const a = { id: "a", meta: { title: "A" } };
  const b = { id: "b", meta: { title: "B" } };
  const once = JSON.stringify({ a, b });
  assert.equal(storage.siteChanged("a", once, JSON.stringify({ a, b: { ...b, meta: { title: "B2" } } })), false);
  assert.equal(storage.siteChanged("a", once, JSON.stringify({ a: { ...a, meta: { title: "A2" } }, b })), true);
  assert.equal(storage.siteChanged("a", once, JSON.stringify({ b })), true, "silinmesi de değişiklik");
  assert.equal(storage.siteChanged("a", once, "{bozuk"), true, "okunamayan değer ihtiyatla değişti sayılır");
});

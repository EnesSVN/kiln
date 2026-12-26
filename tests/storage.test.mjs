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
    this.quota = Infinity;
  }
  getItem(k) {
    return this.map.has(k) ? this.map.get(k) : null;
  }
  setItem(k, v) {
    const s = String(v);
    if (s.length > this.quota) {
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

test("a saved site is read back", () => {
  const s = site("a1", "Deneme");
  assert.deepEqual(storage.saveSite(s), { ok: true });
  assert.equal(storage.loadSite()?.id, "a1");
});

test("listSites gives the id and the title", () => {
  storage.saveSite(site("a1", "Bir"));
  storage.saveSite(site("a2", "İki"));
  const list = storage.listSites().sort((x, y) => x.id.localeCompare(y.id));
  assert.deepEqual(list, [
    { id: "a1", title: "Bir" },
    { id: "a2", title: "İki" },
  ]);
});

test("a record without a title comes back with an empty title — the caller translates", () => {
  // "Untitled site" used to be produced here; the storage layer does not know the interface language.
  store.map.set("kiln:schema", "2");
  store.map.set("kiln:sites", JSON.stringify({ x: { id: "x", meta: {} } }));
  assert.deepEqual(storage.listSites(), [{ id: "x", title: "" }]);
});

test("MIGRATION: old records keyed by title move to ids", () => {
  // v1 layout: key = title, no site.id
  store.map.set(
    "kiln:sites",
    JSON.stringify({ "Eski Site": { meta: { title: "Eski Site" }, nodes: [] } }),
  );
  store.map.set("kiln:current", "Eski Site");

  const list = storage.listSites();
  assert.equal(list.length, 1);
  assert.notEqual(list[0].id, "Eski Site", "the key is no longer the title");
  assert.equal(list[0].title, "Eski Site", "the title is kept");
  assert.equal(store.getItem("kiln:schema"), "2", "the schema version is marked");
  assert.equal(store.getItem("kiln:current"), list[0].id, "the current record was turned into the new id");
});

test("MIGRATION runs once; a second read does not corrupt the data", () => {
  store.map.set("kiln:sites", JSON.stringify({ "Eski": { meta: { title: "Eski" }, nodes: [] } }));
  const first = storage.listSites();
  const second = storage.listSites();
  assert.deepEqual(first, second);
});

test("broken JSON does not lock the user out", () => {
  store.map.set("kiln:sites", "{bu json değil");
  assert.deepEqual(storage.listSites(), []);
  assert.equal(storage.loadSite(), null);
});

test("a record that does not pass the schema returns null but does NOT fail SILENTLY", () => {
  store.map.set("kiln:schema", "2");
  store.map.set("kiln:sites", JSON.stringify({ k: { id: "k", nodes: "dizi değil" } }));
  store.map.set("kiln:current", "k");
  assert.equal(storage.loadSite(), null);
  // It used to fail silently: the user thought they had lost their page,
  // while the bytes were still in storage. The raw data comes back so it can
  // be downloaded.
  const corrupt = storage.corruptRecord();
  assert.ok(corrupt, "the broken record must be reported");
  assert.equal(corrupt.raw.id, "k");
  assert.ok(corrupt.issues.length > 0, "there must be a reason");
});

test("corruptRecord() is cleared when a sound record is read", () => {
  store.map.set("kiln:schema", "2");
  storage.saveSite(site("a1", "Deneme"));
  assert.ok(storage.loadSite());
  assert.equal(storage.corruptRecord(), null);
});

test("when the quota is full, ok:false and a translation key come back", () => {
  store.quota = 10;
  const result = storage.saveSite(site("a1", "Deneme"));
  assert.equal(result.ok, false);
  // A key, not text: the message was hard-coded in Turkish and came out
  // Turkish in the English interface too. Translating is the caller's job.
  assert.equal(result.error.key, "storageQuota");
  assert.match(result.error.data.mb, /^\d+\.\d$/);
});

test("the language preference is kept under a separate key", () => {
  storage.saveLang("tr");
  assert.equal(storage.loadLang(), "tr");
  assert.equal(store.getItem("kiln:sites"), null, "the language does not mix into the site data");
});

/* ----------------------------------------- M36, M29: recovering a broken record */

const backups = () => [...store.map.keys()].filter((k) => k.startsWith("kiln:sites:bozuk:"));

test("M36: unreadable storage is reported on open, and its raw text can be downloaded", () => {
  store.map.set("kiln:schema", "2");
  store.map.set("kiln:sites", "{bu json değil");
  assert.equal(storage.loadSite(), null);
  const corrupt = storage.corruptRecord();
  assert.equal(corrupt?.kind, "store");
  assert.equal(corrupt.raw, "{bu json değil");
});

test("M36: unreadable storage is backed up before it is written over", () => {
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

test("M36: broken storage that cannot be backed up is NOT OVERWRITTEN; the save returns an error key", () => {
  store.map.set("kiln:schema", "2");
  const corruptText = `{${"x".repeat(2000)}`;
  store.map.set("kiln:sites", corruptText);
  // The site fits, the backup of the broken text does not.
  store.quota = 1500;
  const result = storage.saveSite(site("b2", "Yeni"));
  assert.deepEqual(result, { ok: false, error: { key: "storageCorrupt" } });
  assert.equal(store.getItem("kiln:sites"), corruptText);
});

test("M36: the first-open migration does not overwrite unreadable storage with an empty map", () => {
  store.map.set("kiln:sites", "{bozuk");
  storage.listSites();
  assert.equal(store.getItem("kiln:sites"), "{bozuk");
  assert.equal(store.getItem("kiln:schema"), "2");
});

test("M29: a broken site opened from the menu is reported with corruptRecord() too", () => {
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

test("M70: when storage access throws (cookies off) it does not crash, and the save says so", async () => {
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

test("M67: siteChanged looks only at that site's record", () => {
  const a = { id: "a", meta: { title: "A" } };
  const b = { id: "b", meta: { title: "B" } };
  const once = JSON.stringify({ a, b });
  assert.equal(storage.siteChanged("a", once, JSON.stringify({ a, b: { ...b, meta: { title: "B2" } } })), false);
  assert.equal(storage.siteChanged("a", once, JSON.stringify({ a: { ...a, meta: { title: "A2" } }, b })), true);
  assert.equal(storage.siteChanged("a", once, JSON.stringify({ b })), true, "deleting it is a change too");
  assert.equal(storage.siteChanged("a", once, "{bozuk"), true, "a value that cannot be read counts as changed, to be safe");
});

test("the first successful save asks the browser to keep storage, once", async () => {
  const calls = [];
  const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {
      storage: {
        persisted: async () => (calls.push("persisted"), false),
        persist: async () => (calls.push("persist"), true),
      },
    },
  });
  try {
    storage.saveSite(site("a1", "Bir"));
    storage.saveSite(site("a1", "İki"));
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(calls, ["persisted", "persist"]);
  } finally {
    if (original) Object.defineProperty(globalThis, "navigator", original);
    else delete globalThis.navigator;
  }
});

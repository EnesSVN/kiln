import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

/**
 * Images live in IndexedDB instead of localStorage (lib/image-store.ts).
 *
 * Node has no IndexedDB; the back end is faked in memory. The real
 * IndexedDB wrapper (idbBackend) does not run here — it has to be tried by
 * hand in a browser. The target here is the save logic: a reference is
 * given only to a written image, old records move over intact, an image
 * that cannot be written stays in the record.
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
      throw e;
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

class MemoryBackend {
  constructor() {
    this.map = new Map();
    this.corrupt = false;
    this.write = 0;
    this.parsed = 0;
  }
  async put(a, v) {
    this.parsed++;
    if (this.corrupt) throw new Error("idb bozuk");
    this.write++;
    this.map.set(a, v);
  }
  async get(a) {
    return this.map.get(a);
  }
  async keys() {
    return [...this.map.keys()];
  }
  async remove(a) {
    this.map.delete(a);
  }
}

let store;
let backend;
let storage;
let image;

const IMAGE = "data:image/webp;base64," + "QUJD".repeat(500);
const IMAGE2 = "data:image/png;base64," + "WFla".repeat(400);

const site = (id, src = IMAGE) => ({
  id,
  version: 2,
  meta: { title: "Görselli", description: "d", lang: "tr" },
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
      nodes: [
        {
          id: "n1",
          type: "HeroSplit",
          props: { image: { src, alt: "a", sources: [{ w: 400, src }] }, title: "Başlık" },
        },
      ],
    },
  ],
});

const raw = () => JSON.parse(store.getItem("kiln:sites"));
const wait = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0));
};

beforeEach(async () => {
  store = new FakeStorage();
  globalThis.window = { localStorage: store };
  store.setItem("kiln:schema", "2");
  backend = new MemoryBackend();
  image = await import("../.test-build/lib/image-store.js");
  image.setBackend(backend);
  storage = await import(`../.test-build/lib/storage.js?t=${Math.random()}`);
});

test("the first save writes the image embedded; once it is in storage it turns into a reference", async () => {
  const s = site("a1");
  const clone = JSON.parse(JSON.stringify(s));
  assert.deepEqual(storage.saveSite(s), { ok: true });
  assert.equal(raw().a1.pages[0].nodes[0].props.image.src, IMAGE);

  await wait();
  const record = raw().a1.pages[0].nodes[0].props.image;
  assert.match(record.src, /^kiln-img:[0-9a-f]{64}$/);
  assert.equal(record.sources[0].src, record.src, "the same image, a single key");
  assert.equal(backend.map.size, 1);
  // The site in memory did not change.
  assert.deepEqual(s, clone);
});

test("the loaded site brings the images back — the content is exactly the same", async () => {
  const s = site("a1");
  storage.saveSite(s);
  await wait();
  const readCache = storage.loadSite();
  assert.match(readCache.pages[0].nodes[0].props.image.src, /^kiln-img:/);
  const { site: resolved, missing } = await storage.loadImages(readCache);
  assert.equal(missing, 0);
  assert.deepEqual(resolved, s);
});

test("an image already in storage becomes a reference directly on the next save", async () => {
  storage.saveSite(site("a1"));
  await wait();
  const write = backend.write;
  storage.saveSite({ ...site("a1"), meta: { ...site("a1").meta, title: "Yeni" } });
  assert.match(raw().a1.pages[0].nodes[0].props.image.src, /^kiln-img:/);
  await wait();
  assert.equal(backend.write, write, "the same image was not written again");
});

test("without IndexedDB the behaviour is as before: the image is embedded in the record", async () => {
  image.setBackend(null);
  storage.saveSite(site("a1"));
  await wait();
  assert.equal(raw().a1.pages[0].nodes[0].props.image.src, IMAGE);
  assert.equal(storage.loadSite().pages[0].nodes[0].props.image.src, IMAGE);
});

test("if IndexedDB cannot write, the image stays in the record and there is no loop", async () => {
  backend.corrupt = true;
  storage.saveSite(site("a1"));
  await wait();
  const firstAttempt = backend.parsed;
  assert.ok(firstAttempt >= 1, "writing to IndexedDB must be tried at least once");
  // There must be no retrying by itself: while nobody saves, the attempt count stays fixed.
  await wait();
  await wait();
  assert.equal(backend.parsed, firstAttempt);
  storage.saveSite(site("a1"));
  await wait();
  // The second save tries at most as often as the first; the attempt count does not grow exponentially.
  assert.ok(backend.parsed <= firstAttempt * 2, `attempt count ${backend.parsed}`);
  assert.equal(backend.write, 0);
  assert.equal(raw().a1.pages[0].nodes[0].props.image.src, IMAGE);
});

test("MIGRATION: embedded images in an old record move over intact", async () => {
  const old = { a1: site("a1"), b2: site("b2", IMAGE2) };
  store.setItem("kiln:sites", JSON.stringify(old));
  store.setItem("kiln:current", "a1");

  const { moved } = await storage.imageMaintenance();
  assert.equal(moved, 2);
  const record = raw();
  assert.match(record.a1.pages[0].nodes[0].props.image.src, /^kiln-img:/);
  assert.match(record.b2.pages[0].nodes[0].props.image.src, /^kiln-img:/);
  assert.ok(store.getItem("kiln:sites").length < JSON.stringify(old).length / 3);

  for (const id of ["a1", "b2"]) {
    const { site: resolved, missing } = await storage.loadImages(storage.openSite(id));
    assert.equal(missing, 0);
    assert.deepEqual(resolved, old[id]);
  }
});

test("MIGRATION: an old one-page record (version 1) opens as the home page, images included", async () => {
  const { pages, ...max } = site("a1");
  const old = { ...max, version: 1, nodes: pages[0].nodes };
  store.setItem("kiln:sites", JSON.stringify({ a1: old }));
  store.setItem("kiln:current", "a1");

  await storage.imageMaintenance();
  const { site: resolved, missing } = await storage.loadImages(storage.loadSite());
  assert.equal(missing, 0);
  assert.equal(resolved.version, 2);
  assert.deepEqual(resolved.pages, [{ slug: "", title: "Ana sayfa", nodes: old.nodes }]);
});

test("MIGRATION does not touch the record without IndexedDB", async () => {
  image.setBackend(null);
  const old = JSON.stringify({ a1: site("a1") });
  store.setItem("kiln:sites", old);
  assert.deepEqual(await storage.imageMaintenance(), { moved: 0, deleted: 0 });
  assert.equal(store.getItem("kiln:sites"), old);
});

test("an image not referenced by any record is deleted, a used one stays", async () => {
  storage.saveSite(site("a1"));
  storage.saveSite(site("b2", IMAGE2));
  await wait();
  assert.equal(backend.map.size, 2);

  storage.deleteSite("b2");
  const { deleted } = await storage.imageMaintenance();
  assert.equal(deleted, 1);
  assert.equal(backend.map.size, 1);
  const { missing } = await storage.loadImages(storage.openSite("a1"));
  assert.equal(missing, 0);
});

test("if a deleted image is saved again it is written embedded, not as a reference, then stored again", async () => {
  storage.saveSite(site("b2", IMAGE2));
  await wait();
  storage.deleteSite("b2");
  await storage.imageMaintenance();
  assert.equal(backend.map.size, 0);

  storage.saveSite(site("b2", IMAGE2));
  assert.equal(raw().b2.pages[0].nodes[0].props.image.src, IMAGE2, "no reference to a deleted key");
  await wait();
  assert.equal(backend.map.size, 1);
});

/** Channel messages arrive on another task turn; wait until the condition holds. */
const waitUntil = async (condition) => {
  for (let i = 0; i < 100 && !condition(); i++) await new Promise((r) => setTimeout(r, 10));
};

test("M23: if another tab's cleanup deletes an image, the tab holding it in memory writes it back", async () => {
  storage.saveSite(site("a1"));
  await wait();
  const key = [...backend.map.keys()][0];
  // The other tab: it had not seen the reference in the record yet, deleted it and announced it.
  backend.map.delete(key);
  const other = new BroadcastChannel("kiln-images");
  other.postMessage({ kind: "deleted", keys: [key] });
  other.close();
  await waitUntil(() => backend.map.has(key));
  assert.ok(backend.map.has(key), "the image was written back to storage");
  const { missing } = await storage.loadImages(storage.loadSite());
  assert.equal(missing, 0);
});

test("M23: cleanup announces the keys it deleted to the other tabs", async () => {
  storage.saveSite(site("b2", IMAGE2));
  await wait();
  const key = [...backend.map.keys()][0];
  const received = [];
  const other = new BroadcastChannel("kiln-images");
  other.onmessage = (e) => received.push(e.data);
  storage.deleteSite("b2");
  await storage.imageMaintenance();
  await waitUntil(() => received.length > 0);
  other.close();
  assert.deepEqual(received, [{ kind: "deleted", keys: [key] }]);
});

test("M23: an image that cannot be written back leaves the cache, and the next save writes it embedded", async () => {
  storage.saveSite(site("a1"));
  await wait();
  const key = [...backend.map.keys()][0];
  backend.map.delete(key);
  backend.corrupt = true;
  assert.equal(await image.otherTabDeleted({ kind: "deleted", keys: [key] }), 0);
  storage.saveSite(site("a1"));
  assert.equal(raw().a1.pages[0].nodes[0].props.image.src, IMAGE, "no reference to a deleted key");
});

test("M23: an unrecognised announcement is ignored", async () => {
  assert.equal(await image.otherTabDeleted(null), 0);
  assert.equal(await image.otherTabDeleted({ kind: "baska", keys: ["x"] }), 0);
  assert.equal(await image.otherTabDeleted({ kind: "deleted", keys: "x" }), 0);
});

test("M23: a single write error does not turn off reading the stored images", async () => {
  storage.saveSite(site("a1"));
  await wait();
  image.setBackend(backend); // the cache is empty: let the image really be read from storage
  backend.corrupt = true;
  storage.saveSite(site("b2", IMAGE2)); // this image cannot be written
  await wait();
  assert.equal(raw().b2.pages[0].nodes[0].props.image.src, IMAGE2);
  const { missing } = await storage.loadImages(storage.openSite("a1"));
  assert.equal(missing, 0, "reading continues after a write error");
});

test("an image not found in storage stays as a reference and is counted", async () => {
  storage.saveSite(site("a1"));
  await wait();
  backend.map.clear();
  image.setBackend(backend); // the cache is empty too: let it really be read from storage
  const readCache = storage.loadSite();
  const { site: resolved, missing } = await storage.loadImages(readCache);
  assert.equal(missing, 1);
  assert.match(resolved.pages[0].nodes[0].props.image.src, /^kiln-img:/);
  assert.equal(storage.unresolvedImageCount(resolved), 1);
});

test("a save that hit the quota completes in the background once the image is stored", async () => {
  store.quota = 3000; // the record with images does not fit, the record with references does
  const notifications = [];
  const release = storage.onBackgroundSave((id, result) => notifications.push([id, result.ok]));

  const result = storage.saveSite(site("a1"));
  assert.equal(result.ok, false);
  assert.equal(result.error.key, "storageQuota");

  await wait();
  release();
  assert.deepEqual(notifications, [["a1", true]]);
  const { site: resolved } = await storage.loadImages(storage.loadSite());
  assert.equal(resolved.pages[0].nodes[0].props.image.src, IMAGE);
});

test("mapStrings does not change the input and shares the unchanged branch", () => {
  const input = { a: { b: "x" }, c: ["y", { d: "z" }] };
  const clone = JSON.parse(JSON.stringify(input));
  const output = image.mapStrings(input, (s) => (s === "z" ? "Z" : s));
  assert.deepEqual(input, clone);
  assert.equal(output.a, input.a);
  assert.equal(output.c[1].d, "Z");
});

/* ------------------------------------------ M36: images in unreadable storage */

test("M36: while storage cannot be read, image maintenance deletes no images", async () => {
  storage.saveSite(site("a1"));
  await wait();
  assert.equal(backend.map.size, 1);
  store.setItem("kiln:sites", "{bozuk");
  assert.deepEqual(await storage.imageMaintenance(), { moved: 0, deleted: 0 });
  assert.equal(backend.map.size, 1);
});

test("M36: images in backed-up broken storage are kept in the next maintenance too", async () => {
  storage.saveSite(site("a1"));
  await wait();
  const key = [...backend.map.keys()][0];
  // Storage breaks; the reference inside it stays as text.
  store.setItem("kiln:sites", `${store.getItem("kiln:sites")}  {kırık`);
  storage.saveSite(site("b2", IMAGE2));
  await wait();
  await storage.imageMaintenance();
  assert.ok(backend.map.has(key), "an image referenced in the backup was not deleted");
});

/* ------------------------------------------------- M108, M107 */

test("M108: cleanup does not delete an image being written to storage at that moment", async () => {
  // The write is waiting halfway: the key is in storage but not in the cache yet.
  let release;
  const gate = new Promise((r) => (release = r));
  const originalPut = backend.put.bind(backend);
  backend.put = async (a, v) => {
    await originalPut(a, v);
    await gate;
  };
  const write = image.storeImage(IMAGE);
  for (let i = 0; i < 20 && backend.map.size === 0; i++) await new Promise((r) => setTimeout(r, 0));
  assert.equal(backend.map.size, 1);
  // No record references it: the old code counted it as "unused" and deleted it.
  const deleted = await image.deleteUnused(() => new Set());
  assert.equal(deleted, 0);
  release();
  const key = await write;
  assert.ok(backend.map.has(key), "the written image is in storage");
  // The cache knows the image as written; if the record puts a reference, the image must be found.
  const { record } = image.prepareForSave({ src: IMAGE });
  assert.equal(record.src, `${image.REF_PREFIX}${key}`);
});

test("M107: if the IndexedDB open never answers, image loading does not wait forever", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const old = globalThis.indexedDB;
  // The open request fires no event (some private browsing modes).
  globalThis.indexedDB = { open: () => ({}) };
  try {
    image.setBackend(undefined);
    const promise = image.resolveImages({ src: `${image.REF_PREFIX}abc` });
    for (let i = 0; i < 5; i++) await Promise.resolve();
    t.mock.timers.tick(6000);
    const { missing } = await promise;
    assert.equal(missing, 1);
  } finally {
    globalThis.indexedDB = old;
    image.setBackend(backend);
  }
});

test("an image found only in the version history is not deleted by maintenance", async () => {
  storage.saveSite(site("a1"));
  await wait();
  const key = [...backend.map.keys()][0];
  assert.equal(storage.takeVersion("a1", "named", "eski"), true);
  // The site is now saved with another image; the old one is only in the history.
  storage.saveSite(site("a1", IMAGE2));
  await wait();
  await storage.imageMaintenance();
  assert.ok(backend.map.has(key), "an image referenced in the history was not deleted");
  assert.equal(backend.map.size, 2);
});

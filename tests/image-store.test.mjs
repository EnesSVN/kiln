import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

/**
 * Görseller localStorage yerine IndexedDB'de (lib/image-store.ts).
 *
 * Node'da IndexedDB yok; arka uç bellekte taklit ediliyor. Gerçek IndexedDB
 * sarmalayıcısı (idbArkaUc) burada koşmuyor — tarayıcıda elle denenmeli.
 * Buradaki hedef kayıt mantığı: başvuru yalnızca yazılmış görsele verilir,
 * eski kayıtlar bozulmadan taşınır, yazılamayan görsel kayıtta kalır.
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

test("ilk kayıt görseli gömülü yazar, depoya yazılınca başvuruya döner", async () => {
  const s = site("a1");
  const clone = JSON.parse(JSON.stringify(s));
  assert.deepEqual(storage.saveSite(s), { ok: true });
  assert.equal(raw().a1.pages[0].nodes[0].props.image.src, IMAGE);

  await wait();
  const record = raw().a1.pages[0].nodes[0].props.image;
  assert.match(record.src, /^kiln-img:[0-9a-f]{64}$/);
  assert.equal(record.sources[0].src, record.src, "aynı görsel tek anahtar");
  assert.equal(backend.map.size, 1);
  // Bellekteki site değişmedi.
  assert.deepEqual(s, clone);
});

test("yüklenen site görselleri geri getiriyor — içerik birebir aynı", async () => {
  const s = site("a1");
  storage.saveSite(s);
  await wait();
  const readCache = storage.loadSite();
  assert.match(readCache.pages[0].nodes[0].props.image.src, /^kiln-img:/);
  const { site: resolved, missing } = await storage.loadImages(readCache);
  assert.equal(missing, 0);
  assert.deepEqual(resolved, s);
});

test("depoda olan görsel sonraki kayıtta doğrudan başvuru olur", async () => {
  storage.saveSite(site("a1"));
  await wait();
  const write = backend.write;
  storage.saveSite({ ...site("a1"), meta: { ...site("a1").meta, title: "Yeni" } });
  assert.match(raw().a1.pages[0].nodes[0].props.image.src, /^kiln-img:/);
  await wait();
  assert.equal(backend.write, write, "aynı görsel yeniden yazılmadı");
});

test("IndexedDB yoksa davranış eskisi gibi: görsel kayıtta gömülü", async () => {
  image.setBackend(null);
  storage.saveSite(site("a1"));
  await wait();
  assert.equal(raw().a1.pages[0].nodes[0].props.image.src, IMAGE);
  assert.equal(storage.loadSite().pages[0].nodes[0].props.image.src, IMAGE);
});

test("IndexedDB yazamazsa görsel kayıtta kalır, döngüye girmez", async () => {
  backend.corrupt = true;
  storage.saveSite(site("a1"));
  await wait();
  const firstAttempt = backend.parsed;
  assert.ok(firstAttempt >= 1, "IndexedDB'ye en az bir kez yazılmaya çalışılmalı");
  // Kendi kendine yeniden deneme olmamalı: kimse kaydetmezken deneme sayısı sabit kalır.
  await wait();
  await wait();
  assert.equal(backend.parsed, firstAttempt);
  storage.saveSite(site("a1"));
  await wait();
  // İkinci kayıt da en fazla ilki kadar dener; deneme sayısı katlanarak büyümez.
  assert.ok(backend.parsed <= firstAttempt * 2, `deneme sayısı ${backend.parsed}`);
  assert.equal(backend.write, 0);
  assert.equal(raw().a1.pages[0].nodes[0].props.image.src, IMAGE);
});

test("GEÇİŞ: eski kayıttaki gömülü görseller bozulmadan taşınıyor", async () => {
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

test("GEÇİŞ: tek sayfalık eski kayıt (sürüm 1) ana sayfası olarak açılıyor, görseller dahil", async () => {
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

test("GEÇİŞ IndexedDB yokken kayda dokunmuyor", async () => {
  image.setBackend(null);
  const old = JSON.stringify({ a1: site("a1") });
  store.setItem("kiln:sites", old);
  assert.deepEqual(await storage.imageMaintenance(), { moved: 0, deleted: 0 });
  assert.equal(store.getItem("kiln:sites"), old);
});

test("hiçbir kayıtta geçmeyen görsel siliniyor, kullanılan kalıyor", async () => {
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

test("silinen görsel yeniden kaydedilirse başvuru değil gömülü yazılır, sonra yeniden depolanır", async () => {
  storage.saveSite(site("b2", IMAGE2));
  await wait();
  storage.deleteSite("b2");
  await storage.imageMaintenance();
  assert.equal(backend.map.size, 0);

  storage.saveSite(site("b2", IMAGE2));
  assert.equal(raw().b2.pages[0].nodes[0].props.image.src, IMAGE2, "silinmiş anahtara başvuru yok");
  await wait();
  assert.equal(backend.map.size, 1);
});

/** Kanal mesajları başka görev turunda gelir; koşul tutana kadar bekle. */
const waitUntil = async (condition) => {
  for (let i = 0; i < 100 && !condition(); i++) await new Promise((r) => setTimeout(r, 10));
};

test("M23: başka sekmenin temizliği görseli silerse bellekte tutan sekme geri yazar", async () => {
  storage.saveSite(site("a1"));
  await wait();
  const key = [...backend.map.keys()][0];
  // Öbür sekme: kayıtta henüz başvuru görmedi, sildi ve duyurdu.
  backend.map.delete(key);
  const other = new BroadcastChannel("kiln-images");
  other.postMessage({ kind: "deleted", keys: [key] });
  other.close();
  await waitUntil(() => backend.map.has(key));
  assert.ok(backend.map.has(key), "görsel depoya geri yazıldı");
  const { missing } = await storage.loadImages(storage.loadSite());
  assert.equal(missing, 0);
});

test("M23: temizlik sildiği anahtarları öbür sekmelere duyuruyor", async () => {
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

test("M23: geri yazılamayan görsel önbellekten çıkar, sonraki kayıt onu gömülü yazar", async () => {
  storage.saveSite(site("a1"));
  await wait();
  const key = [...backend.map.keys()][0];
  backend.map.delete(key);
  backend.corrupt = true;
  assert.equal(await image.otherTabDeleted({ kind: "deleted", keys: [key] }), 0);
  storage.saveSite(site("a1"));
  assert.equal(raw().a1.pages[0].nodes[0].props.image.src, IMAGE, "silinmiş anahtara başvuru yok");
});

test("M23: tanınmayan duyuru yok sayılıyor", async () => {
  assert.equal(await image.otherTabDeleted(null), 0);
  assert.equal(await image.otherTabDeleted({ kind: "baska", keys: ["x"] }), 0);
  assert.equal(await image.otherTabDeleted({ kind: "deleted", keys: "x" }), 0);
});

test("M23: tek yazma hatası depodaki görsellerin okunmasını kapatmıyor", async () => {
  storage.saveSite(site("a1"));
  await wait();
  image.setBackend(backend); // önbellek boş: görsel gerçekten depodan okunsun
  backend.corrupt = true;
  storage.saveSite(site("b2", IMAGE2)); // bu görsel yazılamıyor
  await wait();
  assert.equal(raw().b2.pages[0].nodes[0].props.image.src, IMAGE2);
  const { missing } = await storage.loadImages(storage.openSite("a1"));
  assert.equal(missing, 0, "yazma hatasından sonra okuma sürüyor");
});

test("depoda bulunmayan görsel başvuru olarak kalır ve sayılır", async () => {
  storage.saveSite(site("a1"));
  await wait();
  backend.map.clear();
  image.setBackend(backend); // önbellek de boş: gerçekten depodan okunsun
  const readCache = storage.loadSite();
  const { site: resolved, missing } = await storage.loadImages(readCache);
  assert.equal(missing, 1);
  assert.match(resolved.pages[0].nodes[0].props.image.src, /^kiln-img:/);
  assert.equal(storage.unresolvedImageCount(resolved), 1);
});

test("kotaya takılan kayıt görsel depolanınca arka planda tamamlanıyor", async () => {
  store.kota = 3000; // görselli kayıt sığmıyor, başvurulu kayıt sığıyor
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

test("dizeleriDonustur girdiyi değiştirmiyor, değişmeyen dalı paylaşıyor", () => {
  const input = { a: { b: "x" }, c: ["y", { d: "z" }] };
  const clone = JSON.parse(JSON.stringify(input));
  const output = image.mapStrings(input, (s) => (s === "z" ? "Z" : s));
  assert.deepEqual(input, clone);
  assert.equal(output.a, input.a);
  assert.equal(output.c[1].d, "Z");
});

/* ------------------------------------------ M36: okunamayan depo görselleri */

test("M36: depo okunamıyorken görsel bakımı hiçbir görseli silmiyor", async () => {
  storage.saveSite(site("a1"));
  await wait();
  assert.equal(backend.map.size, 1);
  store.setItem("kiln:sites", "{bozuk");
  assert.deepEqual(await storage.imageMaintenance(), { moved: 0, deleted: 0 });
  assert.equal(backend.map.size, 1);
});

test("M36: yedeklenen bozuk depodaki görseller sonraki bakımda da korunuyor", async () => {
  storage.saveSite(site("a1"));
  await wait();
  const key = [...backend.map.keys()][0];
  // Depo bozuluyor; içindeki başvuru metin olarak duruyor.
  store.setItem("kiln:sites", `${store.getItem("kiln:sites")}  {kırık`);
  storage.saveSite(site("b2", IMAGE2));
  await wait();
  await storage.imageMaintenance();
  assert.ok(backend.map.has(key), "yedekte başvurusu olan görsel silinmedi");
});

/* ------------------------------------------------- M108, M107 */

test("M108: temizlik, o anda depoya yazılmakta olan görseli silmiyor", async () => {
  // Yazma yarıda bekliyor: anahtar depoda ama önbelleğe henüz geçmedi.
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
  // Hiçbir kayıtta başvurusu yok: eski kod bunu "kullanılmıyor" sayıp siliyordu.
  const deleted = await image.deleteUnused(() => new Set());
  assert.equal(deleted, 0);
  release();
  const key = await write;
  assert.ok(backend.map.has(key), "yazılan görsel depoda");
  // Önbellek görseli yazılmış biliyor; kayıt başvuru koyarsa görsel bulunmalı.
  const { record } = image.prepareForSave({ src: IMAGE });
  assert.equal(record.src, `${image.REF_PREFIX}${key}`);
});

test("M107: IndexedDB açılışı yanıt vermezse görsel yükleme sonsuza dek beklemiyor", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const old = globalThis.indexedDB;
  // open isteği hiçbir olay tetiklemiyor (bazı özel gezinti modları).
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

test("yalnızca sürüm geçmişinde geçen görsel bakımda silinmiyor", async () => {
  storage.saveSite(site("a1"));
  await wait();
  const key = [...backend.map.keys()][0];
  assert.equal(storage.takeVersion("a1", "named", "eski"), true);
  // Site artık başka bir görselle kayıtlı; eskisi yalnızca geçmişte.
  storage.saveSite(site("a1", IMAGE2));
  await wait();
  await storage.imageMaintenance();
  assert.ok(backend.map.has(key), "geçmişte başvurusu olan görsel silinmedi");
  assert.equal(backend.map.size, 2);
});

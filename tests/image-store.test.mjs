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

class BellekArkaUc {
  constructor() {
    this.map = new Map();
    this.bozuk = false;
    this.yazma = 0;
    this.deneme = 0;
  }
  async koy(a, v) {
    this.deneme++;
    if (this.bozuk) throw new Error("idb bozuk");
    this.yazma++;
    this.map.set(a, v);
  }
  async al(a) {
    return this.map.get(a);
  }
  async anahtarlar() {
    return [...this.map.keys()];
  }
  async sil(a) {
    this.map.delete(a);
  }
}

let depo;
let arka;
let storage;
let gorsel;

const GORSEL = "data:image/webp;base64," + "QUJD".repeat(500);
const GORSEL2 = "data:image/png;base64," + "WFla".repeat(400);

const site = (id, src = GORSEL) => ({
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

const ham = () => JSON.parse(depo.getItem("kiln:sites"));
const bekle = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0));
};

beforeEach(async () => {
  depo = new SahteDepo();
  globalThis.window = { localStorage: depo };
  depo.setItem("kiln:schema", "2");
  arka = new BellekArkaUc();
  gorsel = await import("../.test-build/lib/image-store.js");
  gorsel.arkaUcuAyarla(arka);
  storage = await import(`../.test-build/lib/storage.js?t=${Math.random()}`);
});

test("ilk kayıt görseli gömülü yazar, depoya yazılınca başvuruya döner", async () => {
  const s = site("a1");
  const kopya = JSON.parse(JSON.stringify(s));
  assert.deepEqual(storage.saveSite(s), { ok: true });
  assert.equal(ham().a1.pages[0].nodes[0].props.image.src, GORSEL);

  await bekle();
  const kayit = ham().a1.pages[0].nodes[0].props.image;
  assert.match(kayit.src, /^kiln-img:[0-9a-f]{64}$/);
  assert.equal(kayit.sources[0].src, kayit.src, "aynı görsel tek anahtar");
  assert.equal(arka.map.size, 1);
  // Bellekteki site değişmedi.
  assert.deepEqual(s, kopya);
});

test("yüklenen site görselleri geri getiriyor — içerik birebir aynı", async () => {
  const s = site("a1");
  storage.saveSite(s);
  await bekle();
  const okunan = storage.loadSite();
  assert.match(okunan.pages[0].nodes[0].props.image.src, /^kiln-img:/);
  const { site: cozulen, eksik } = await storage.gorselleriYukle(okunan);
  assert.equal(eksik, 0);
  assert.deepEqual(cozulen, s);
});

test("depoda olan görsel sonraki kayıtta doğrudan başvuru olur", async () => {
  storage.saveSite(site("a1"));
  await bekle();
  const yazma = arka.yazma;
  storage.saveSite({ ...site("a1"), meta: { ...site("a1").meta, title: "Yeni" } });
  assert.match(ham().a1.pages[0].nodes[0].props.image.src, /^kiln-img:/);
  await bekle();
  assert.equal(arka.yazma, yazma, "aynı görsel yeniden yazılmadı");
});

test("IndexedDB yoksa davranış eskisi gibi: görsel kayıtta gömülü", async () => {
  gorsel.arkaUcuAyarla(null);
  storage.saveSite(site("a1"));
  await bekle();
  assert.equal(ham().a1.pages[0].nodes[0].props.image.src, GORSEL);
  assert.equal(storage.loadSite().pages[0].nodes[0].props.image.src, GORSEL);
});

test("IndexedDB yazamazsa görsel kayıtta kalır, döngüye girmez", async () => {
  arka.bozuk = true;
  storage.saveSite(site("a1"));
  await bekle();
  const ilkKayit = arka.deneme;
  assert.ok(ilkKayit >= 1, "IndexedDB'ye en az bir kez yazılmaya çalışılmalı");
  // Kendi kendine yeniden deneme olmamalı: kimse kaydetmezken deneme sayısı sabit kalır.
  await bekle();
  await bekle();
  assert.equal(arka.deneme, ilkKayit);
  storage.saveSite(site("a1"));
  await bekle();
  // İkinci kayıt da en fazla ilki kadar dener; deneme sayısı katlanarak büyümez.
  assert.ok(arka.deneme <= ilkKayit * 2, `deneme sayısı ${arka.deneme}`);
  assert.equal(arka.yazma, 0);
  assert.equal(ham().a1.pages[0].nodes[0].props.image.src, GORSEL);
});

test("GEÇİŞ: eski kayıttaki gömülü görseller bozulmadan taşınıyor", async () => {
  const eski = { a1: site("a1"), b2: site("b2", GORSEL2) };
  depo.setItem("kiln:sites", JSON.stringify(eski));
  depo.setItem("kiln:current", "a1");

  const { tasinan } = await storage.gorselBakimi();
  assert.equal(tasinan, 2);
  const kayit = ham();
  assert.match(kayit.a1.pages[0].nodes[0].props.image.src, /^kiln-img:/);
  assert.match(kayit.b2.pages[0].nodes[0].props.image.src, /^kiln-img:/);
  assert.ok(depo.getItem("kiln:sites").length < JSON.stringify(eski).length / 3);

  for (const id of ["a1", "b2"]) {
    const { site: cozulen, eksik } = await storage.gorselleriYukle(storage.openSite(id));
    assert.equal(eksik, 0);
    assert.deepEqual(cozulen, eski[id]);
  }
});

test("GEÇİŞ: tek sayfalık eski kayıt (sürüm 1) ana sayfası olarak açılıyor, görseller dahil", async () => {
  const { pages, ...ust } = site("a1");
  const eski = { ...ust, version: 1, nodes: pages[0].nodes };
  depo.setItem("kiln:sites", JSON.stringify({ a1: eski }));
  depo.setItem("kiln:current", "a1");

  await storage.gorselBakimi();
  const { site: cozulen, eksik } = await storage.gorselleriYukle(storage.loadSite());
  assert.equal(eksik, 0);
  assert.equal(cozulen.version, 2);
  assert.deepEqual(cozulen.pages, [{ slug: "", title: "Ana sayfa", nodes: eski.nodes }]);
});

test("GEÇİŞ IndexedDB yokken kayda dokunmuyor", async () => {
  gorsel.arkaUcuAyarla(null);
  const eski = JSON.stringify({ a1: site("a1") });
  depo.setItem("kiln:sites", eski);
  assert.deepEqual(await storage.gorselBakimi(), { tasinan: 0, silinen: 0 });
  assert.equal(depo.getItem("kiln:sites"), eski);
});

test("hiçbir kayıtta geçmeyen görsel siliniyor, kullanılan kalıyor", async () => {
  storage.saveSite(site("a1"));
  storage.saveSite(site("b2", GORSEL2));
  await bekle();
  assert.equal(arka.map.size, 2);

  storage.deleteSite("b2");
  const { silinen } = await storage.gorselBakimi();
  assert.equal(silinen, 1);
  assert.equal(arka.map.size, 1);
  const { eksik } = await storage.gorselleriYukle(storage.openSite("a1"));
  assert.equal(eksik, 0);
});

test("silinen görsel yeniden kaydedilirse başvuru değil gömülü yazılır, sonra yeniden depolanır", async () => {
  storage.saveSite(site("b2", GORSEL2));
  await bekle();
  storage.deleteSite("b2");
  await storage.gorselBakimi();
  assert.equal(arka.map.size, 0);

  storage.saveSite(site("b2", GORSEL2));
  assert.equal(ham().b2.pages[0].nodes[0].props.image.src, GORSEL2, "silinmiş anahtara başvuru yok");
  await bekle();
  assert.equal(arka.map.size, 1);
});

/** Kanal mesajları başka görev turunda gelir; koşul tutana kadar bekle. */
const bekleKi = async (kosul) => {
  for (let i = 0; i < 100 && !kosul(); i++) await new Promise((r) => setTimeout(r, 10));
};

test("M23: başka sekmenin temizliği görseli silerse bellekte tutan sekme geri yazar", async () => {
  storage.saveSite(site("a1"));
  await bekle();
  const anahtar = [...arka.map.keys()][0];
  // Öbür sekme: kayıtta henüz başvuru görmedi, sildi ve duyurdu.
  arka.map.delete(anahtar);
  const obur = new BroadcastChannel("kiln-gorseller");
  obur.postMessage({ tur: "silindi", anahtarlar: [anahtar] });
  obur.close();
  await bekleKi(() => arka.map.has(anahtar));
  assert.ok(arka.map.has(anahtar), "görsel depoya geri yazıldı");
  const { eksik } = await storage.gorselleriYukle(storage.loadSite());
  assert.equal(eksik, 0);
});

test("M23: temizlik sildiği anahtarları öbür sekmelere duyuruyor", async () => {
  storage.saveSite(site("b2", GORSEL2));
  await bekle();
  const anahtar = [...arka.map.keys()][0];
  const gelen = [];
  const obur = new BroadcastChannel("kiln-gorseller");
  obur.onmessage = (e) => gelen.push(e.data);
  storage.deleteSite("b2");
  await storage.gorselBakimi();
  await bekleKi(() => gelen.length > 0);
  obur.close();
  assert.deepEqual(gelen, [{ tur: "silindi", anahtarlar: [anahtar] }]);
});

test("M23: geri yazılamayan görsel önbellekten çıkar, sonraki kayıt onu gömülü yazar", async () => {
  storage.saveSite(site("a1"));
  await bekle();
  const anahtar = [...arka.map.keys()][0];
  arka.map.delete(anahtar);
  arka.bozuk = true;
  assert.equal(await gorsel.baskaSekmeSildi({ tur: "silindi", anahtarlar: [anahtar] }), 0);
  storage.saveSite(site("a1"));
  assert.equal(ham().a1.pages[0].nodes[0].props.image.src, GORSEL, "silinmiş anahtara başvuru yok");
});

test("M23: tanınmayan duyuru yok sayılıyor", async () => {
  assert.equal(await gorsel.baskaSekmeSildi(null), 0);
  assert.equal(await gorsel.baskaSekmeSildi({ tur: "baska", anahtarlar: ["x"] }), 0);
  assert.equal(await gorsel.baskaSekmeSildi({ tur: "silindi", anahtarlar: "x" }), 0);
});

test("M23: tek yazma hatası depodaki görsellerin okunmasını kapatmıyor", async () => {
  storage.saveSite(site("a1"));
  await bekle();
  gorsel.arkaUcuAyarla(arka); // önbellek boş: görsel gerçekten depodan okunsun
  arka.bozuk = true;
  storage.saveSite(site("b2", GORSEL2)); // bu görsel yazılamıyor
  await bekle();
  assert.equal(ham().b2.pages[0].nodes[0].props.image.src, GORSEL2);
  const { eksik } = await storage.gorselleriYukle(storage.openSite("a1"));
  assert.equal(eksik, 0, "yazma hatasından sonra okuma sürüyor");
});

test("depoda bulunmayan görsel başvuru olarak kalır ve sayılır", async () => {
  storage.saveSite(site("a1"));
  await bekle();
  arka.map.clear();
  gorsel.arkaUcuAyarla(arka); // önbellek de boş: gerçekten depodan okunsun
  const okunan = storage.loadSite();
  const { site: cozulen, eksik } = await storage.gorselleriYukle(okunan);
  assert.equal(eksik, 1);
  assert.match(cozulen.pages[0].nodes[0].props.image.src, /^kiln-img:/);
  assert.equal(storage.cozulmemisGorsel(cozulen), 1);
});

test("kotaya takılan kayıt görsel depolanınca arka planda tamamlanıyor", async () => {
  depo.kota = 3000; // görselli kayıt sığmıyor, başvurulu kayıt sığıyor
  const bildirim = [];
  const birak = storage.arkaPlanKaydiniDinle((id, sonuc) => bildirim.push([id, sonuc.ok]));

  const sonuc = storage.saveSite(site("a1"));
  assert.equal(sonuc.ok, false);
  assert.equal(sonuc.hata.anahtar, "storageQuota");

  await bekle();
  birak();
  assert.deepEqual(bildirim, [["a1", true]]);
  const { site: cozulen } = await storage.gorselleriYukle(storage.loadSite());
  assert.equal(cozulen.pages[0].nodes[0].props.image.src, GORSEL);
});

test("dizeleriDonustur girdiyi değiştirmiyor, değişmeyen dalı paylaşıyor", () => {
  const girdi = { a: { b: "x" }, c: ["y", { d: "z" }] };
  const kopya = JSON.parse(JSON.stringify(girdi));
  const cikti = gorsel.dizeleriDonustur(girdi, (s) => (s === "z" ? "Z" : s));
  assert.deepEqual(girdi, kopya);
  assert.equal(cikti.a, girdi.a);
  assert.equal(cikti.c[1].d, "Z");
});

/* ------------------------------------------ M36: okunamayan depo görselleri */

test("M36: depo okunamıyorken görsel bakımı hiçbir görseli silmiyor", async () => {
  storage.saveSite(site("a1"));
  await bekle();
  assert.equal(arka.map.size, 1);
  depo.setItem("kiln:sites", "{bozuk");
  assert.deepEqual(await storage.gorselBakimi(), { tasinan: 0, silinen: 0 });
  assert.equal(arka.map.size, 1);
});

test("M36: yedeklenen bozuk depodaki görseller sonraki bakımda da korunuyor", async () => {
  storage.saveSite(site("a1"));
  await bekle();
  const anahtar = [...arka.map.keys()][0];
  // Depo bozuluyor; içindeki başvuru metin olarak duruyor.
  depo.setItem("kiln:sites", `${depo.getItem("kiln:sites")}  {kırık`);
  storage.saveSite(site("b2", GORSEL2));
  await bekle();
  await storage.gorselBakimi();
  assert.ok(arka.map.has(anahtar), "yedekte başvurusu olan görsel silinmedi");
});

/* ------------------------------------------------- M108, M107 */

test("M108: temizlik, o anda depoya yazılmakta olan görseli silmiyor", async () => {
  // Yazma yarıda bekliyor: anahtar depoda ama önbelleğe henüz geçmedi.
  let birak;
  const kapi = new Promise((r) => (birak = r));
  const asilKoy = arka.koy.bind(arka);
  arka.koy = async (a, v) => {
    await asilKoy(a, v);
    await kapi;
  };
  const yazma = gorsel.gorselDepola(GORSEL);
  for (let i = 0; i < 20 && arka.map.size === 0; i++) await new Promise((r) => setTimeout(r, 0));
  assert.equal(arka.map.size, 1);
  // Hiçbir kayıtta başvurusu yok: eski kod bunu "kullanılmıyor" sayıp siliyordu.
  const silinen = await gorsel.kullanilmayanlariSil(() => new Set());
  assert.equal(silinen, 0);
  birak();
  const anahtar = await yazma;
  assert.ok(arka.map.has(anahtar), "yazılan görsel depoda");
  // Önbellek görseli yazılmış biliyor; kayıt başvuru koyarsa görsel bulunmalı.
  const { kayit } = gorsel.kaydaHazirla({ src: GORSEL });
  assert.equal(kayit.src, `${gorsel.REF_ONEK}${anahtar}`);
});

test("M107: IndexedDB açılışı yanıt vermezse görsel yükleme sonsuza dek beklemiyor", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const eski = globalThis.indexedDB;
  // open isteği hiçbir olay tetiklemiyor (bazı özel gezinti modları).
  globalThis.indexedDB = { open: () => ({}) };
  try {
    gorsel.arkaUcuAyarla(undefined);
    const soz = gorsel.gorselleriCoz({ src: `${gorsel.REF_ONEK}abc` });
    for (let i = 0; i < 5; i++) await Promise.resolve();
    t.mock.timers.tick(6000);
    const { eksik } = await soz;
    assert.equal(eksik, 1);
  } finally {
    globalThis.indexedDB = eski;
    gorsel.arkaUcuAyarla(arka);
  }
});

test("yalnızca sürüm geçmişinde geçen görsel bakımda silinmiyor", async () => {
  storage.saveSite(site("a1"));
  await bekle();
  const anahtar = [...arka.map.keys()][0];
  assert.equal(storage.surumAl("a1", "adli", "eski"), true);
  // Site artık başka bir görselle kayıtlı; eskisi yalnızca geçmişte.
  storage.saveSite(site("a1", GORSEL2));
  await bekle();
  await storage.gorselBakimi();
  assert.ok(arka.map.has(anahtar), "geçmişte başvurusu olan görsel silinmedi");
  assert.equal(arka.map.size, 2);
});

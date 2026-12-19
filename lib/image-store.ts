/**
 * Yüklenen görsellerin tarayıcı deposu — IndexedDB.
 *
 * Görseller site JSON'una data URI olarak gömülüyor ve kayıt localStorage'a
 * gidiyordu. localStorage'ın sınırı kaynağa göre 5–10 MB ve dizeleri UTF-16
 * tutuyor: üç dört fotoğraf kotayı dolduruyor, kullanıcı "kaydedilemedi"
 * uyarısıyla karşılaşıyordu. IndexedDB'nin sınırı diskin bir oranı.
 *
 * Bellekteki site DEĞİŞMİYOR: editör, tuval, JSON indirme ve export hâlâ data
 * URI görüyor. Yalnızca localStorage'a yazılan kayıtta görselin yerine kısa
 * bir başvuru duruyor ("kiln-img:<sha256>"). Başvuru ancak görsel IndexedDB'ye
 * YAZILDIKTAN sonra kullanılıyor; yazılamazsa (özel gezinti, eski tarayıcı)
 * kayıt eskisi gibi data URI taşıyor. Yani en kötü durumda davranış eskisi.
 *
 * STUDIO'YA AİT. Çıktı repo'suna gitmez; blocks/ bunu bilmez.
 */

export const REF_PREFIX = "kiln-img:";

/** Depolama arka ucu — testlerde bellekte, tarayıcıda IndexedDB. */
export type ImageBackend = {
  put(key: string, data: string): Promise<void>;
  get(key: string): Promise<string | undefined>;
  keys(): Promise<string[]>;
  remove(key: string): Promise<void>;
};

/* ------------------------------------------------------------ IndexedDB */

const DB_NAME = "kiln";
const DB_VERSION = 1;
const STORE = "gorseller";
/**
 * Veritabanı bu sürede açılmazsa vazgeçiliyor. Bazı tarayıcılar (özel
 * gezinti, bozuk profil) open isteğine hiç yanıt vermiyor; bekleyen açılış
 * editörü "Yükleniyor"da bırakıyordu. Vazgeçince görseller kayıtta gömülü
 * kalıyor, depodakiler eksik sayılıyor.
 */
const OPEN_TIMEOUT_MS = 5000;

function promisifyRequest<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((ok, error) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => error(r.error);
  });
}

function idbBackend(): ImageBackend | null {
  if (typeof indexedDB === "undefined") return null;

  let opening: Promise<IDBDatabase> | null = null;
  const open = () =>
    (opening ??= new Promise<IDBDatabase>((ok, error) => {
      const sure = setTimeout(() => {
        opening = null;
        error(new Error("indexedDB açılmadı"));
      }, OPEN_TIMEOUT_MS);
      const done = () => clearTimeout(sure);
      const r = indexedDB.open(DB_NAME, DB_VERSION);
      r.onupgradeneeded = () => {
        if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE);
      };
      r.onsuccess = () => {
        done();
        ok(r.result);
      };
      r.onerror = () => {
        done();
        opening = null;
        error(r.error);
      };
      // Başka sekme eski sürümü tutuyorsa bekleme yerine vazgeç: kayıt inline kalır.
      r.onblocked = () => {
        done();
        opening = null;
        error(new Error("indexedDB blocked"));
      };
    }));

  const transaction = async <T>(mode: IDBTransactionMode, is: (d: IDBObjectStore) => IDBRequest<T>) => {
    const db = await open();
    const tx = db.transaction(STORE, mode);
    const result = await promisifyRequest(is(tx.objectStore(STORE)));
    if (mode === "readwrite") {
      // "Yazıldı" demek için işlemin TAMAMLANMASINI bekle, isteğin değil.
      await new Promise<void>((ok, error) => {
        tx.oncomplete = () => ok();
        tx.onerror = () => error(tx.error);
        tx.onabort = () => error(tx.error ?? new Error("aborted"));
      });
    }
    return result;
  };

  return {
    put: async (a, v) => {
      await transaction("readwrite", (d) => d.put(v, a));
    },
    get: async (a) => (await transaction("readonly", (d) => d.get(a))) as string | undefined,
    keys: async () => (await transaction("readonly", (d) => d.getAllKeys())).map(String),
    remove: async (a) => {
      await transaction("readwrite", (d) => d.delete(a));
    },
  };
}

/* ----------------------------------------------------------- durum */

let backend: ImageBackend | null | undefined;
/** Yazıldığı DOĞRULANMIŞ görseller: data URI → anahtar. */
let written = new Map<string, string>();
/** Okunmuş ya da yazılmış görseller: anahtar → data URI. */
let readCache = new Map<string, string>();
/** Süren yazmalar: data URI → anahtar sözü. */
let pending = new Map<string, Promise<string | null>>();
/**
 * Depoya yazılmakta olan anahtarlar. Temizlik bunları silmiyor: yazma
 * silmeden önce başladıysa silme yazılanı götürür, önbellek ise görseli
 * "yazıldı" bilip kayda başvurusunu koyardı.
 */
let writing = new Set<string>();
/**
 * Yazma bir kez hata verdiyse bu oturumda bir daha denenmez (kayıt gömülü
 * kalır). OKUMA açık kalıyor: depodaki görseller yazılamasa da yüklenir.
 */
let writeDisabled = false;

/*
 * Sekmeler arası bildirim. Bir sekmenin temizliği, öteki sekmenin az önce
 * yazdığı ama localStorage'a henüz başvuru olarak geçmemiş (ya da geri al
 * geçmişinde duran) görseli silebilir. Silen sekme silinen anahtarları
 * duyurur; görseli bellekte tutan sekme onu depoya geri yazar. Böylece o
 * sekmenin yazdığı ya da yazacağı başvuru boşa düşmez.
 */
const CHANNEL_NAME = "kiln-images";
let channel: BroadcastChannel | null | undefined;

function getChannel(): BroadcastChannel | null {
  if (channel !== undefined) return channel;
  channel = typeof BroadcastChannel === "function" ? new BroadcastChannel(CHANNEL_NAME) : null;
  if (channel) {
    channel.onmessage = (e: MessageEvent) => void otherTabDeleted(e.data);
    // Node'da (testler) açık kanal süreci beklettirmesin.
    (channel as unknown as { unref?: () => void }).unref?.();
  }
  return channel;
}

function ink(): ImageBackend | null {
  if (backend === undefined) backend = idbBackend();
  if (backend) getChannel();
  return backend;
}

/** Testler için: arka ucu değiştirir ve önbelleği boşaltır. */
export function setBackend(updated: ImageBackend | null | undefined): void {
  backend = updated;
  written = new Map();
  readCache = new Map();
  pending = new Map();
  writing = new Set();
  writeDisabled = false;
  channel?.close();
  channel = undefined;
}

/* ------------------------------------------------------- saf yardımcılar */

export function isEmbedded(v: unknown): v is string {
  return typeof v === "string" && v.startsWith("data:image/");
}

export function isRef(v: unknown): v is string {
  return typeof v === "string" && v.startsWith(REF_PREFIX);
}

/**
 * Değerdeki her dizeyi `donustur`den geçirir; dönen değer farklıysa
 * yerine koyar. Girdi DEĞİŞTİRİLMEZ — değişen dallar kopyalanır.
 */
export function mapStrings<T>(value: T, transform: (s: string) => string): T {
  const walk = (v: unknown): unknown => {
    if (typeof v === "string") return transform(v);
    if (Array.isArray(v)) {
      let changed = false;
      const updated = v.map((x) => {
        const y = walk(x);
        if (y !== x) changed = true;
        return y;
      });
      return changed ? updated : v;
    }
    if (v && typeof v === "object") {
      let changed = false;
      const updated: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(v)) {
        const y = walk(x);
        if (y !== x) changed = true;
        updated[k] = y;
      }
      return changed ? updated : v;
    }
    return v;
  };
  return walk(value) as T;
}

/** Değerdeki dizeleri toplar (filtreye uyanları, tekrarsız). */
export function collectStrings(value: unknown, matches: (s: string) => boolean): string[] {
  const found = new Set<string>();
  mapStrings(value, (s) => {
    if (matches(s)) found.add(s);
    return s;
  });
  return [...found];
}

/**
 * Kayıt için kuru kopya: yazıldığı doğrulanmış görseller başvuruya döner,
 * henüz yazılmamışlar `bekleyen` listesine girer ve kayıtta OLDUĞU GİBİ kalır.
 */
export function prepareForSave<T>(value: T): { record: T; pending: string[] } {
  const pending = new Set<string>();
  const record = mapStrings(value, (s) => {
    if (!isEmbedded(s)) return s;
    const key = written.get(s);
    if (key) return REF_PREFIX + key;
    pending.add(s);
    return s;
  });
  return { record, pending: [...pending] };
}

/* --------------------------------------------------------- anahtar */

async function generateKey(data: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const summary = await subtle.digest("SHA-256", new TextEncoder().encode(data));
    return Array.from(new Uint8Array(summary), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  // crypto.subtle yalnızca güvenli bağlamda var (https / localhost). Yoksa
  // iki farklı tohumlu FNV + uzunluk: çakışma ihtimali pratikte yok.
  const fnv = (seed: number) => {
    let h = seed;
    for (let i = 0; i < data.length; i++) {
      h ^= data.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, "0");
  };
  return `${fnv(0x811c9dc5)}${fnv(0x01234567)}${data.length.toString(16)}`;
}

/* ------------------------------------------------------------ işlemler */

/**
 * Görseli depoya yazar. Yazıldığı doğrulanırsa anahtarı döner, yazılamazsa
 * null (çağıran görseli kayıtta gömülü bırakır).
 */
export function storeImage(data: string): Promise<string | null> {
  if (!isEmbedded(data)) return Promise.resolve(null);
  const ready = written.get(data);
  if (ready) return Promise.resolve(ready);
  // Aynı görsel için süren yazma varsa onu bekle: her tuş vuruşundaki kayıt
  // aynı görseli yeniden özetleyip yazmasın.
  let promise = pending.get(data);
  if (!promise) {
    promise = writeAndVerify(data).finally(() => pending.delete(data));
    pending.set(data, promise);
  }
  return promise;
}

async function writeAndVerify(data: string): Promise<string | null> {
  const d = ink();
  if (!d || writeDisabled) return null;
  try {
    const key = await generateKey(data);
    // Eşzamanlı aynı görselin iki yazması olabilir (temizlik önbellekten
    // çıkarınca); sayaç değil küme yeter, ikisi de aynı veriyi yazıyor.
    writing.add(key);
    try {
      await d.put(key, data);
    } finally {
      writing.delete(key);
    }
    written.set(data, key);
    readCache.set(key, data);
    return key;
  } catch (err) {
    console.warn("[gorseller] IndexedDB'ye yazılamadı, görseller kayıtta gömülü kalacak", err);
    writeDisabled = true;
    return null;
  }
}

/**
 * Değerdeki başvuruları görsellerle değiştirir. Bulunamayan başvuru
 * OLDUĞU GİBİ kalır (silinmez: veri yerinde dursun, export ve editör
 * bunu ayrıca söylüyor).
 */
export async function resolveImages<T>(value: T): Promise<{ value: T; missing: number }> {
  const refs = collectStrings(value, isRef);
  if (!refs.length) return { value, missing: 0 };

  const d = ink();
  const found = new Map<string, string>();
  for (const ref of refs) {
    const key = ref.slice(REF_PREFIX.length);
    let data = readCache.get(key);
    if (data === undefined && d) {
      try {
        data = await d.get(key);
      } catch (err) {
        console.warn("[gorseller] okunamadı", err);
      }
    }
    if (typeof data === "string") {
      readCache.set(key, data);
      written.set(data, key);
      found.set(ref, data);
    }
  }
  return {
    value: mapStrings(value, (s) => found.get(s) ?? s),
    missing: refs.length - found.size,
  };
}

/**
 * Hiçbir kayıtta geçmeyen görselleri siler.
 *
 * `kullanilan` ÇAĞRI ANINDA okunmuş olmalı. Silinecekler önbellekten de
 * aynı anda (senkron) çıkarılıyor: bu andan sonraki bir kayıt onları
 * başvuru sanıp yazamasın, gömülü yazsın ve yeniden depolasın.
 */
export async function deleteUnused(
  getUsed: () => Set<string> | null,
): Promise<number> {
  const d = ink();
  if (!d) return 0;
  let keys: string[];
  try {
    keys = await d.keys();
  } catch {
    return 0;
  }
  const inUse = getUsed();
  // Çağıran kullanılanları bilemedi (ör. depo okunamıyor): hiçbir şey silinmez.
  if (!inUse) return 0;
  const toDelete = keys.filter((a) => !inUse.has(a));
  for (const a of toDelete) {
    const data = readCache.get(a);
    readCache.delete(a);
    if (data !== undefined) written.delete(data);
  }
  const deleted: string[] = [];
  for (const a of toDelete) {
    // Bu arada yeniden yazılmaya başlandı ya da yeniden okundu: artık kullanılıyor.
    if (writing.has(a) || readCache.has(a)) continue;
    try {
      await d.remove(a);
      deleted.push(a);
    } catch {
      // Silinemeyen görsel yer kaplar ama veri kaybı değil.
    }
  }
  // Duyuru silmeden SONRA: geri yazan sekme silmenin önüne geçmesin.
  if (deleted.length) getChannel()?.postMessage({ kind: "deleted", keys: deleted });
  return deleted.length;
}

/**
 * Başka sekme bu anahtarları sildi. Bu sekmenin önbelleğinde olanlar depoya
 * geri yazılır: sekme onları kullanıyor olabilir ve başvurusunu kaydetmiş ya
 * da kaydedecek olabilir. Geri yazılamayan önbellekten çıkar; sonraki kayıt
 * onu gömülü yazar. Gerçekten kullanılmayanlar sonraki temizlikte gider.
 */
export async function otherTabDeleted(message: unknown): Promise<number> {
  const m = message as { kind?: unknown; keys?: unknown } | null;
  if (!m || m.kind !== "deleted" || !Array.isArray(m.keys)) return 0;
  const d = ink();
  let writtenBack = 0;
  for (const a of m.keys) {
    if (typeof a !== "string") continue;
    const data = readCache.get(a);
    if (data === undefined) continue;
    try {
      if (!d || writeDisabled) throw new Error("yazma kapalı");
      await d.put(a, data);
      writtenBack++;
    } catch {
      readCache.delete(a);
      written.delete(data);
    }
  }
  return writtenBack;
}

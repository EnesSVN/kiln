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

export const REF_ONEK = "kiln-img:";

/** Depolama arka ucu — testlerde bellekte, tarayıcıda IndexedDB. */
export type GorselArkaUc = {
  koy(anahtar: string, veri: string): Promise<void>;
  al(anahtar: string): Promise<string | undefined>;
  anahtarlar(): Promise<string[]>;
  sil(anahtar: string): Promise<void>;
};

/* ------------------------------------------------------------ IndexedDB */

const DB_ADI = "kiln";
const DB_SURUM = 1;
const DEPO = "gorseller";
/**
 * Veritabanı bu sürede açılmazsa vazgeçiliyor. Bazı tarayıcılar (özel
 * gezinti, bozuk profil) open isteğine hiç yanıt vermiyor; bekleyen açılış
 * editörü "Yükleniyor"da bırakıyordu. Vazgeçince görseller kayıtta gömülü
 * kalıyor, depodakiler eksik sayılıyor.
 */
const ACILIS_SURESI_MS = 5000;

function istek<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((ok, hata) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => hata(r.error);
  });
}

function idbArkaUc(): GorselArkaUc | null {
  if (typeof indexedDB === "undefined") return null;

  let acilis: Promise<IDBDatabase> | null = null;
  const ac = () =>
    (acilis ??= new Promise<IDBDatabase>((ok, hata) => {
      const sure = setTimeout(() => {
        acilis = null;
        hata(new Error("indexedDB açılmadı"));
      }, ACILIS_SURESI_MS);
      const bitti = () => clearTimeout(sure);
      const r = indexedDB.open(DB_ADI, DB_SURUM);
      r.onupgradeneeded = () => {
        if (!r.result.objectStoreNames.contains(DEPO)) r.result.createObjectStore(DEPO);
      };
      r.onsuccess = () => {
        bitti();
        ok(r.result);
      };
      r.onerror = () => {
        bitti();
        acilis = null;
        hata(r.error);
      };
      // Başka sekme eski sürümü tutuyorsa bekleme yerine vazgeç: kayıt inline kalır.
      r.onblocked = () => {
        bitti();
        acilis = null;
        hata(new Error("indexedDB blocked"));
      };
    }));

  const islem = async <T>(kip: IDBTransactionMode, is: (d: IDBObjectStore) => IDBRequest<T>) => {
    const db = await ac();
    const tx = db.transaction(DEPO, kip);
    const sonuc = await istek(is(tx.objectStore(DEPO)));
    if (kip === "readwrite") {
      // "Yazıldı" demek için işlemin TAMAMLANMASINI bekle, isteğin değil.
      await new Promise<void>((ok, hata) => {
        tx.oncomplete = () => ok();
        tx.onerror = () => hata(tx.error);
        tx.onabort = () => hata(tx.error ?? new Error("aborted"));
      });
    }
    return sonuc;
  };

  return {
    koy: async (a, v) => {
      await islem("readwrite", (d) => d.put(v, a));
    },
    al: async (a) => (await islem("readonly", (d) => d.get(a))) as string | undefined,
    anahtarlar: async () => (await islem("readonly", (d) => d.getAllKeys())).map(String),
    sil: async (a) => {
      await islem("readwrite", (d) => d.delete(a));
    },
  };
}

/* ----------------------------------------------------------- durum */

let arkaUc: GorselArkaUc | null | undefined;
/** Yazıldığı DOĞRULANMIŞ görseller: data URI → anahtar. */
let yazilan = new Map<string, string>();
/** Okunmuş ya da yazılmış görseller: anahtar → data URI. */
let okunan = new Map<string, string>();
/** Süren yazmalar: data URI → anahtar sözü. */
let suren = new Map<string, Promise<string | null>>();
/**
 * Depoya yazılmakta olan anahtarlar. Temizlik bunları silmiyor: yazma
 * silmeden önce başladıysa silme yazılanı götürür, önbellek ise görseli
 * "yazıldı" bilip kayda başvurusunu koyardı.
 */
let yaziliyor = new Set<string>();
/**
 * Yazma bir kez hata verdiyse bu oturumda bir daha denenmez (kayıt gömülü
 * kalır). OKUMA açık kalıyor: depodaki görseller yazılamasa da yüklenir.
 */
let yazmaKapali = false;

/*
 * Sekmeler arası bildirim. Bir sekmenin temizliği, öteki sekmenin az önce
 * yazdığı ama localStorage'a henüz başvuru olarak geçmemiş (ya da geri al
 * geçmişinde duran) görseli silebilir. Silen sekme silinen anahtarları
 * duyurur; görseli bellekte tutan sekme onu depoya geri yazar. Böylece o
 * sekmenin yazdığı ya da yazacağı başvuru boşa düşmez.
 */
const KANAL_ADI = "kiln-gorseller";
let kanal: BroadcastChannel | null | undefined;

function kanalAl(): BroadcastChannel | null {
  if (kanal !== undefined) return kanal;
  kanal = typeof BroadcastChannel === "function" ? new BroadcastChannel(KANAL_ADI) : null;
  if (kanal) {
    kanal.onmessage = (e: MessageEvent) => void baskaSekmeSildi(e.data);
    // Node'da (testler) açık kanal süreci beklettirmesin.
    (kanal as unknown as { unref?: () => void }).unref?.();
  }
  return kanal;
}

function uc(): GorselArkaUc | null {
  if (arkaUc === undefined) arkaUc = idbArkaUc();
  if (arkaUc) kanalAl();
  return arkaUc;
}

/** Testler için: arka ucu değiştirir ve önbelleği boşaltır. */
export function arkaUcuAyarla(yeni: GorselArkaUc | null | undefined): void {
  arkaUc = yeni;
  yazilan = new Map();
  okunan = new Map();
  suren = new Map();
  yaziliyor = new Set();
  yazmaKapali = false;
  kanal?.close();
  kanal = undefined;
}

/* ------------------------------------------------------- saf yardımcılar */

export function gomuluMu(v: unknown): v is string {
  return typeof v === "string" && v.startsWith("data:image/");
}

export function refMi(v: unknown): v is string {
  return typeof v === "string" && v.startsWith(REF_ONEK);
}

/**
 * Değerdeki her dizeyi `donustur`den geçirir; dönen değer farklıysa
 * yerine koyar. Girdi DEĞİŞTİRİLMEZ — değişen dallar kopyalanır.
 */
export function dizeleriDonustur<T>(deger: T, donustur: (s: string) => string): T {
  const gez = (v: unknown): unknown => {
    if (typeof v === "string") return donustur(v);
    if (Array.isArray(v)) {
      let degisti = false;
      const yeni = v.map((x) => {
        const y = gez(x);
        if (y !== x) degisti = true;
        return y;
      });
      return degisti ? yeni : v;
    }
    if (v && typeof v === "object") {
      let degisti = false;
      const yeni: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(v)) {
        const y = gez(x);
        if (y !== x) degisti = true;
        yeni[k] = y;
      }
      return degisti ? yeni : v;
    }
    return v;
  };
  return gez(deger) as T;
}

/** Değerdeki dizeleri toplar (filtreye uyanları, tekrarsız). */
export function dizeleriTopla(deger: unknown, uyan: (s: string) => boolean): string[] {
  const bulunan = new Set<string>();
  dizeleriDonustur(deger, (s) => {
    if (uyan(s)) bulunan.add(s);
    return s;
  });
  return [...bulunan];
}

/**
 * Kayıt için kuru kopya: yazıldığı doğrulanmış görseller başvuruya döner,
 * henüz yazılmamışlar `bekleyen` listesine girer ve kayıtta OLDUĞU GİBİ kalır.
 */
export function kaydaHazirla<T>(deger: T): { kayit: T; bekleyen: string[] } {
  const bekleyen = new Set<string>();
  const kayit = dizeleriDonustur(deger, (s) => {
    if (!gomuluMu(s)) return s;
    const anahtar = yazilan.get(s);
    if (anahtar) return REF_ONEK + anahtar;
    bekleyen.add(s);
    return s;
  });
  return { kayit, bekleyen: [...bekleyen] };
}

/* --------------------------------------------------------- anahtar */

async function anahtarUret(veri: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const ozet = await subtle.digest("SHA-256", new TextEncoder().encode(veri));
    return Array.from(new Uint8Array(ozet), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  // crypto.subtle yalnızca güvenli bağlamda var (https / localhost). Yoksa
  // iki farklı tohumlu FNV + uzunluk: çakışma ihtimali pratikte yok.
  const fnv = (tohum: number) => {
    let h = tohum;
    for (let i = 0; i < veri.length; i++) {
      h ^= veri.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, "0");
  };
  return `${fnv(0x811c9dc5)}${fnv(0x01234567)}${veri.length.toString(16)}`;
}

/* ------------------------------------------------------------ işlemler */

/**
 * Görseli depoya yazar. Yazıldığı doğrulanırsa anahtarı döner, yazılamazsa
 * null (çağıran görseli kayıtta gömülü bırakır).
 */
export function gorselDepola(veri: string): Promise<string | null> {
  if (!gomuluMu(veri)) return Promise.resolve(null);
  const hazir = yazilan.get(veri);
  if (hazir) return Promise.resolve(hazir);
  // Aynı görsel için süren yazma varsa onu bekle: her tuş vuruşundaki kayıt
  // aynı görseli yeniden özetleyip yazmasın.
  let soz = suren.get(veri);
  if (!soz) {
    soz = yazVeDogrula(veri).finally(() => suren.delete(veri));
    suren.set(veri, soz);
  }
  return soz;
}

async function yazVeDogrula(veri: string): Promise<string | null> {
  const d = uc();
  if (!d || yazmaKapali) return null;
  try {
    const anahtar = await anahtarUret(veri);
    // Eşzamanlı aynı görselin iki yazması olabilir (temizlik önbellekten
    // çıkarınca); sayaç değil küme yeter, ikisi de aynı veriyi yazıyor.
    yaziliyor.add(anahtar);
    try {
      await d.koy(anahtar, veri);
    } finally {
      yaziliyor.delete(anahtar);
    }
    yazilan.set(veri, anahtar);
    okunan.set(anahtar, veri);
    return anahtar;
  } catch (err) {
    console.warn("[gorseller] IndexedDB'ye yazılamadı, görseller kayıtta gömülü kalacak", err);
    yazmaKapali = true;
    return null;
  }
}

/**
 * Değerdeki başvuruları görsellerle değiştirir. Bulunamayan başvuru
 * OLDUĞU GİBİ kalır (silinmez: veri yerinde dursun, export ve editör
 * bunu ayrıca söylüyor).
 */
export async function gorselleriCoz<T>(deger: T): Promise<{ deger: T; eksik: number }> {
  const refler = dizeleriTopla(deger, refMi);
  if (!refler.length) return { deger, eksik: 0 };

  const d = uc();
  const bulunan = new Map<string, string>();
  for (const ref of refler) {
    const anahtar = ref.slice(REF_ONEK.length);
    let veri = okunan.get(anahtar);
    if (veri === undefined && d) {
      try {
        veri = await d.al(anahtar);
      } catch (err) {
        console.warn("[gorseller] okunamadı", err);
      }
    }
    if (typeof veri === "string") {
      okunan.set(anahtar, veri);
      yazilan.set(veri, anahtar);
      bulunan.set(ref, veri);
    }
  }
  return {
    deger: dizeleriDonustur(deger, (s) => bulunan.get(s) ?? s),
    eksik: refler.length - bulunan.size,
  };
}

/**
 * Hiçbir kayıtta geçmeyen görselleri siler.
 *
 * `kullanilan` ÇAĞRI ANINDA okunmuş olmalı. Silinecekler önbellekten de
 * aynı anda (senkron) çıkarılıyor: bu andan sonraki bir kayıt onları
 * başvuru sanıp yazamasın, gömülü yazsın ve yeniden depolasın.
 */
export async function kullanilmayanlariSil(
  kullanilan: () => Set<string> | null,
): Promise<number> {
  const d = uc();
  if (!d) return 0;
  let anahtarlar: string[];
  try {
    anahtarlar = await d.anahtarlar();
  } catch {
    return 0;
  }
  const kullanimda = kullanilan();
  // Çağıran kullanılanları bilemedi (ör. depo okunamıyor): hiçbir şey silinmez.
  if (!kullanimda) return 0;
  const silinecek = anahtarlar.filter((a) => !kullanimda.has(a));
  for (const a of silinecek) {
    const veri = okunan.get(a);
    okunan.delete(a);
    if (veri !== undefined) yazilan.delete(veri);
  }
  const silinenler: string[] = [];
  for (const a of silinecek) {
    // Bu arada yeniden yazılmaya başlandı ya da yeniden okundu: artık kullanılıyor.
    if (yaziliyor.has(a) || okunan.has(a)) continue;
    try {
      await d.sil(a);
      silinenler.push(a);
    } catch {
      // Silinemeyen görsel yer kaplar ama veri kaybı değil.
    }
  }
  // Duyuru silmeden SONRA: geri yazan sekme silmenin önüne geçmesin.
  if (silinenler.length) kanalAl()?.postMessage({ tur: "silindi", anahtarlar: silinenler });
  return silinenler.length;
}

/**
 * Başka sekme bu anahtarları sildi. Bu sekmenin önbelleğinde olanlar depoya
 * geri yazılır: sekme onları kullanıyor olabilir ve başvurusunu kaydetmiş ya
 * da kaydedecek olabilir. Geri yazılamayan önbellekten çıkar; sonraki kayıt
 * onu gömülü yazar. Gerçekten kullanılmayanlar sonraki temizlikte gider.
 */
export async function baskaSekmeSildi(mesaj: unknown): Promise<number> {
  const m = mesaj as { tur?: unknown; anahtarlar?: unknown } | null;
  if (!m || m.tur !== "silindi" || !Array.isArray(m.anahtarlar)) return 0;
  const d = uc();
  let geriYazilan = 0;
  for (const a of m.anahtarlar) {
    if (typeof a !== "string") continue;
    const veri = okunan.get(a);
    if (veri === undefined) continue;
    try {
      if (!d || yazmaKapali) throw new Error("yazma kapalı");
      await d.koy(a, veri);
      geriYazilan++;
    } catch {
      okunan.delete(a);
      yazilan.delete(veri);
    }
  }
  return geriYazilan;
}

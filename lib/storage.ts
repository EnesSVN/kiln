import {
  REF_PREFIX,
  collectStrings,
  isEmbedded,
  storeImage,
  resolveImages,
  prepareForSave,
  deleteUnused,
  isRef,
} from "./image-store";
import { SiteSchema, issueLine } from "./schema";
import type { Site } from "./types";
import { newId } from "./kimlik";

/**
 * Depolama sınırı.
 *
 * "localStorage" kelimesi uygulamada SADECE bu dosyada geçer. Faz 3'te
 * export, ileride başka bir arka uç gelirse orası da bu üç fonksiyonu
 * değiştirmeden çalışmalı.
 *
 * Kayıtlar site.id ile anahtarlanır. Başlıkla anahtarlamak yanlıştı:
 * kullanıcı başlığı değiştirdiğinde eski kayıt öksüz kalıp yenisi
 * oluşuyordu.
 */
const SITES_KEY = "kiln:sites";
const CURRENT_KEY = "kiln:current";
const SCHEMA_KEY = "kiln:schema";

/** 1 = başlıkla anahtarlı (eski) · 2 = id ile anahtarlı */
const SCHEMA_VERSION = "2";

/**
 * SSR'da localStorage yok. Sunucuda çağrılırsa sessizce boş dönmeli.
 *
 * Çerezler ya da site verisi kapalıyken `window.localStorage`'a ERİŞMEK
 * bile hata fırlatıyor (SecurityError). Bu denetim try dışındaydı: editör
 * ve önizleme ilk render'da çöküyor, hiç açılmıyordu.
 */
function available(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return !!window.localStorage;
  } catch {
    return false;
  }
}

/** Tarayıcıdayız ama depo kapalı: kayıt yapılamıyor, bunu söylemek gerek. */
const storageUnavailable = () => typeof window !== "undefined" && !available();

/** Okunamayan depo yazılmadan önce buraya, zaman damgasıyla kopyalanıyor. */
const BACKUP_PREFIX = "kiln:sites:bozuk:";

/**
 * Depo okunuyor. Ayrıştırılamayan depo `bozuk` alanında ham metin olarak
 * dönüyor; kayıtlar o durumda boş.
 *
 * Bozuk depo yalnızca boş sayılıyordu: ilk kayıt öteki bütün sitelerin
 * baytını eziyor, görsel bakımı ise hiçbir kayıtta başvuru göremeyip
 * IndexedDB'deki bütün görselleri siliyordu.
 */
function readStorage(): { records: Record<string, unknown>; corrupt: string | null } {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(SITES_KEY);
    if (!raw) return { records: {}, corrupt: null };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { records: {}, corrupt: raw };
    }
    return { records: parsed as Record<string, unknown>, corrupt: null };
  } catch {
    // Bozuk JSON kullanıcıyı kilitlemesin: editör boş siteyle açılıyor.
    return { records: {}, corrupt: raw };
  }
}

function readRaw(): Record<string, unknown> {
  return readStorage().records;
}

function backupKeys(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const k = window.localStorage.key(i);
    if (k?.startsWith(BACKUP_PREFIX)) keys.push(k);
  }
  return keys;
}

/**
 * Depo bozuksa ham metni yedek anahtarına kopyalar; yazmadan önce çağrılır.
 * Yedeklenemezse false: çağıran depoyu EZMEMELİ.
 */
function backupCorrupt(): boolean {
  const { corrupt } = readStorage();
  if (corrupt === null) return true;
  try {
    // Aynı metin zaten yedeklendiyse (ör. önceki yazma kotaya takıldı) yeniden yazma.
    if (backupKeys().some((k) => window.localStorage.getItem(k) === corrupt)) return true;
    window.localStorage.setItem(`${BACKUP_PREFIX}${Date.now()}`, corrupt);
    console.warn("[storage] okunamayan depo yedeklendi");
    return true;
  } catch (err) {
    console.error("[storage] okunamayan depo yedeklenemedi, üzerine yazılmıyor", err);
    return false;
  }
}

/**
 * Tek seferlik geçiş: başlıkla anahtarlı kayıtları id'ye taşır.
 *
 * Eski kayıtlarda site.id yok; her birine kimlik üretip haritayı yeniden
 * anahtarlıyoruz. kiln:current da eski başlıktan yeni id'ye çevriliyor.
 */
function migrateOnce(): void {
  if (window.localStorage.getItem(SCHEMA_KEY) === SCHEMA_VERSION) return;

  // Okunamayan depoda taşınacak bir şey yok; üzerine boş harita yazılmasın.
  if (readStorage().corrupt !== null) {
    window.localStorage.setItem(SCHEMA_KEY, SCHEMA_VERSION);
    return;
  }

  try {
    const old = readRaw();
    const oldCurrent = window.localStorage.getItem(CURRENT_KEY);
    const next: Record<string, unknown> = {};
    let nextCurrent: string | null = null;

    for (const [key, value] of Object.entries(old)) {
      if (!value || typeof value !== "object") continue;
      const site = value as Record<string, unknown>;
      const id =
        typeof site.id === "string" && site.id ? site.id : newId();

      next[id] = { ...site, id };
      if (key === oldCurrent) nextCurrent = id;
    }

    window.localStorage.setItem(SITES_KEY, JSON.stringify(next));
    if (nextCurrent) window.localStorage.setItem(CURRENT_KEY, nextCurrent);
    else if (oldCurrent && !next[oldCurrent]) window.localStorage.removeItem(CURRENT_KEY);
  } catch (err) {
    console.error("[storage] geçiş başarısız", err);
  }

  window.localStorage.setItem(SCHEMA_KEY, SCHEMA_VERSION);
}

function readAll(): Record<string, unknown> {
  if (!available()) return {};
  migrateOnce();
  return readRaw();
}

/**
 * Okunamayan kayıt.
 *
 * `null` dönmek yetmiyordu: şemadan geçmeyen site sessizce yok sayılıyor,
 * editör demoyu açıyor ve kullanıcı sayfasının silindiğini sanıyordu. Bayt
 * hâlâ oradaydı — kimse söylemiyordu. Artık ham veri ve gerekçe geri
 * dönüyor, editör bunu şeritte gösterip JSON olarak indirtebiliyor.
 */
export type CorruptRecord = {
  /**
   * Şemadan geçmeyen ham nesne — indirilebilsin, onarılabilsin diye
   * saklanıyor. `depo` türünde depo metninin kendisi (JSON değil).
   */
  raw: unknown;
  /** "meta.title: Too big…" gibi, kullanıcıya gösterilecek kadar kısa. */
  issues: string[];
  /**
   * site: tek bir site şemadan geçmedi (onarılabilir).
   * depo: bütün depo okunamadı (yalnızca indirilebilir).
   */
  kind: "site" | "store";
  /** Bozuk sitenin kimliği; onarılınca aynı kimlikle kaydediliyor. */
  id?: string;
};

function issueLines(issues: { path: PropertyKey[]; message: string }[]): string[] {
  return issues.map(issueLine);
}

let lastCorruptRecord: CorruptRecord | null = null;

/** loadSite() ya da openSite() null döndüyse sebebini verir; sağlamsa null. */
export function corruptRecord(): CorruptRecord | null {
  return lastCorruptRecord;
}

/**
 * Geçerli siteyi döndürür. Kayıt yoksa ya da bozuksa null.
 * Şemadan geçmeyen veri ASLA döndürülmez — bozuk localStorage yüzünden
 * editör beyaz ekrana düşmesin. Ama sessizce de düşmez: bozukKayit()
 * ham veriyi ve gerekçeyi tutuyor.
 */
export function loadSite(): Site | null {
  lastCorruptRecord = null;
  if (!available()) return null;

  const all = readAll();
  const { corrupt } = readStorage();
  if (corrupt !== null) {
    console.warn("[storage] site deposu okunamadı");
    lastCorruptRecord = { raw: corrupt, issues: [], kind: "store" };
    return null;
  }
  const current = window.localStorage.getItem(CURRENT_KEY);
  const raw = current ? all[current] : undefined;
  if (raw === undefined) return null;

  const result = SiteSchema.safeParse(raw);
  if (!result.success) {
    const issues = issueLines(result.error.issues);
    console.warn("[storage] kayıtlı site şemadan geçmedi", issues);
    lastCorruptRecord = { raw: raw, issues, kind: "site", id: current ?? undefined };
    return null;
  }
  return result.data;
}

/**
 * Kayıt sonucu.
 *
 * void dönmek yetmiyordu: kota dolduğunda kullanıcı yazmaya devam ediyor,
 * hiçbir şey kaydedilmiyor ve bunu ancak sayfayı yenileyince fark ediyordu.
 * Sessiz veri kaybı en kötü hata türü.
 */
/**
 * Hata ANAHTAR olarak dönüyor, metin olarak değil.
 *
 * Metin dönüyordu ve sabit Türkçeydi: İngilizce arayüzde kota uyarısı,
 * "Site kaydedilemedi" ve "Kayıt silinemedi" Türkçe çıkıyordu. Bu dosya
 * arayüz dilini bilmiyor (bilmemeli de) — çeviriyi çağıran yapıyor.
 */
export type StorageError =
  | { key: "storageQuota"; data: { mb: string } }
  | { key: "storageDenied" }
  | { key: "storageDeleteFailed" }
  /** Depo okunamıyordu ve yedeklenemedi: üzerine yazılmadı. */
  | { key: "storageCorrupt" };

export type SaveResult = { ok: true } | { ok: false; error: StorageError };

/**
 * Kota hatası mı?
 *
 * `instanceof DOMException` ile bakılıyordu; test bunun fazla dar olduğunu
 * gösterdi. Safari'nin özel gezinti modu gibi ortamlar farklı bir hata
 * sınıfı fırlatabiliyor — sınıfa değil ADA ve KODA bakmak daha sağlam.
 */
function isQuotaError(err: unknown): boolean {
  const e = err as { name?: unknown; code?: unknown } | null;
  if (!e || typeof e !== "object") return false;
  return (
    e.name === "QuotaExceededError" ||
    e.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    e.code === 22
  );
}

/**
 * Kaydedilen son sürüm, site başına. Görseller IndexedDB'ye yazılınca kayıt
 * bu sürümle yenileniyor — arada yeni bir kayıt geldiyse o kazanır.
 */
const lastVersion = new Map<string, Site>();
/** Son saveSite hangi siteyi geçerli yaptı — ilk kayıt kotaya takıldıysa
 *  geçerli işareti de yazılamamıştır; arka plan kaydı onu tamamlar. */
let lastValid: string | null = null;

type BackgroundListener = (id: string, result: SaveResult) => void;
const listeners = new Set<BackgroundListener>();

/**
 * Görseller depoya yazıldıktan sonra yapılan ikinci kaydı dinler.
 *
 * İlk kayıt kotaya takıldıysa (büyük görsel henüz gömülüyken) ikinci kayıt
 * genelde başarılı olur; editör uyarıyı buradan kaldırıyor. Dönen fonksiyon
 * aboneliği bitirir.
 */
export function onBackgroundSave(fn: BackgroundListener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Son yazmanın üzerine yazdığı ve yazdığı kayıt; sürüm geçmişi okuyor. */
let lastWrite: { id: string; prev: unknown; updated: unknown } | null = null;

function write(site: Site, makeCurrent: boolean): SaveResult {
  if (!backupCorrupt()) return { ok: false, error: { key: "storageCorrupt" } };
  const all = readAll();
  const { record, pending } = prepareForSave(site);
  lastWrite = { id: site.id, prev: all[site.id], updated: record };
  all[site.id] = record;

  if (pending.length) storeInBackground(site.id, pending);

  try {
    window.localStorage.setItem(SITES_KEY, JSON.stringify(all));
    if (makeCurrent) window.localStorage.setItem(CURRENT_KEY, site.id);
    return { ok: true };
  } catch (err) {
    console.error("[storage] kaydedilemedi", err);
    if (isQuotaError(err)) {
      const mb = (JSON.stringify(all).length / 1024 / 1024).toFixed(1);
      return { ok: false, error: { key: "storageQuota", data: { mb } } };
    }
    return { ok: false, error: { key: "storageDenied" } };
  }
}

function storeInBackground(id: string, pending: string[]): void {
  void (async () => {
    const keys = await Promise.all(pending.map(storeImage));
    // Hiçbiri yazılamadıysa (IndexedDB yok/bozuk) kayıt gömülü kalır; döngü yok.
    if (!keys.some(Boolean)) return;
    const current = lastVersion.get(id);
    if (!current) return;
    const result = write(current, lastValid === id);
    for (const fn of listeners) fn(id, result);
  })();
}

/**
 * Siteyi id'siyle kaydeder ve geçerli kayıt yapar.
 *
 * Görseller: IndexedDB'de olanlar kayda kısa başvuru olarak yazılır, henüz
 * olmayanlar bu kayıtta gömülü kalır ve arka planda depoya yazılıp kayıt
 * yenilenir (lib/image-store.ts). Bellekteki site değişmez.
 */
export function saveSite(site: Site): SaveResult {
  if (storageUnavailable()) return { ok: false, error: { key: "storageDenied" } };
  if (!available()) return { ok: true };
  lastVersion.set(site.id, site);
  lastValid = site.id;
  const result = write(site, true);
  // Üzerine yazılan hâl gerekiyorsa geçmişe giriyor (bkz. sürüm geçmişi).
  if (result.ok && lastWrite?.id === site.id) addToHistory(site.id, lastWrite.prev, lastWrite.updated);
  return result;
}

/**
 * Kayıttaki görsel başvurularını IndexedDB'den geri getirir.
 *
 * loadSite/openSite senkron ve başvurulu siteyi döndürüyor; görselleri
 * görmek isteyen (editör, önizleme) bunu bekliyor. Bulunamayan görsel
 * başvuru olarak kalır, sayısı `eksik`te.
 */
export async function loadImages(site: Site): Promise<{ site: Site; missing: number }> {
  const { value, missing } = await resolveImages(site);
  return { site: value, missing };
}

/** Sitede geri getirilememiş görsel başvurusu sayısı (export öncesi denetim). */
export function unresolvedImageCount(site: Site): number {
  return collectStrings(site, isRef).length;
}

/**
 * Açılışta bir kez: eski kayıtlardaki gömülü görselleri IndexedDB'ye taşır,
 * hiçbir kayıtta geçmeyen görselleri siler.
 *
 * Taşıma kaydı BOZMAZ: görsel ancak depoya yazıldığı doğrulandıktan sonra
 * başvuruya döner. IndexedDB yoksa hiçbir şey değişmez. Bozuk (şemadan
 * geçmeyen) kayıtlara da aynı işlem uygulanır — içerik aynı kalıyor, yalnızca
 * görselin durduğu yer değişiyor; kurtarma indirmesi başvuruyu taşır.
 */
export async function imageMaintenance(): Promise<{ moved: number; deleted: number }> {
  if (!available()) return { moved: 0, deleted: 0 };
  // Okunamayan depoda hangi görselin kullanıldığı bilinemez: hiçbirine dokunma.
  if (readStorage().corrupt !== null) return { moved: 0, deleted: 0 };

  const embedded = collectStrings(readAll(), isEmbedded);
  let moved = 0;
  if (embedded.length) {
    const result = await Promise.all(embedded.map(storeImage));
    moved = result.filter(Boolean).length;
    if (moved) {
      // Yazmadan hemen önce YENİDEN oku: bekleme sırasında editör kaydetmiş olabilir.
      const { record } = prepareForSave(readAll());
      try {
        if (readStorage().corrupt !== null) throw new Error("depo okunamıyor");
        window.localStorage.setItem(SITES_KEY, JSON.stringify(record));
      } catch (err) {
        console.warn("[storage] görsel taşıma kaydı yazılamadı", err);
        moved = 0;
      }
    }
  }

  const deleted = await deleteUnused(() => {
    // null: depo bu arada okunamaz oldu, silme yapılmasın.
    if (readStorage().corrupt !== null) return null;
    const keys = new Set<string>();
    for (const ref of collectStrings(readAll(), isRef)) keys.add(ref.slice(REF_PREFIX.length));
    // Yedeklenen bozuk depolardaki başvurular da kullanılıyor sayılır:
    // kurtarılınca görselleri yerinde olsun.
    const pattern = new RegExp(`${REF_PREFIX}([0-9a-z]+)`, "g");
    // Geçmişteki sürümlerin görselleri de: o hâline dönülünce yerinde olsun.
    for (const k of [...backupKeys(), ...historyKeys()]) {
      for (const m of (window.localStorage.getItem(k) ?? "").matchAll(pattern)) keys.add(m[1]);
    }
    return keys;
  });

  return { moved, deleted };
}

/**
 * Belirli bir siteyi id'siyle açar ve geçerli kayıt yapar.
 *
 * loadSite() yalnızca "geçerli" siteyi biliyordu; site seçici için hangi
 * kaydın açılacağını dışarıdan söyleyebilmek gerekiyor.
 */
export function openSite(id: string): Site | null {
  if (!available()) return null;
  const raw = readAll()[id];
  if (raw === undefined) return null;

  lastCorruptRecord = null;
  const result = SiteSchema.safeParse(raw);
  if (!result.success) {
    console.warn("[storage] kayıt şemadan geçmedi", result.error.issues);
    // Açılıştaki şeritle aynı bilgi: editör menüden açılan bozuk siteyi de
    // indirtebilsin, onarabilsin.
    lastCorruptRecord = { raw: raw, issues: issueLines(result.error.issues), kind: "site", id };
    return null;
  }
  lastValid = id;
  try {
    window.localStorage.setItem(CURRENT_KEY, id);
  } catch {
    // Geçerli kayıt işaretlenemese de site açılabilir.
  }
  return result.data;
}

/**
 * Siteyi siler. Silinen site geçerli kayıtsa işaret de kaldırılır —
 * yoksa editör var olmayan bir id'yi açmaya çalışıp demoya düşerdi.
 */
export function deleteSite(id: string): SaveResult {
  if (!available()) return { ok: true };
  const all = readAll();
  if (!(id in all)) return { ok: true };
  delete all[id];
  lastVersion.delete(id);
  if (lastValid === id) lastValid = null;

  try {
    window.localStorage.setItem(SITES_KEY, JSON.stringify(all));
    if (window.localStorage.getItem(CURRENT_KEY) === id) {
      window.localStorage.removeItem(CURRENT_KEY);
    }
    // Sitenin geçmişi de gidiyor; silinen sitenin sürümüne dönülecek yer yok.
    window.localStorage.removeItem(`${HISTORY_PREFIX}${id}`);
    window.localStorage.removeItem(`${HISTORY_SUMMARY_PREFIX}${id}`);
    return { ok: true };
  } catch (err) {
    console.error("[storage] silinemedi", err);
    return { ok: false, error: { key: "storageDeleteFailed" } };
  }
}

/** Kayıtlı siteler: seçim arayüzü hem kimliği hem görünen adı ister. */
export function listSites(): { id: string; title: string }[] {
  return Object.entries(readAll()).map(([id, value]) => {
    const site = value as { meta?: { title?: unknown } } | null;
    const title = site?.meta?.title;
    return {
      id,
      // Başlıksız kayıt: çeviri burada YOK, id'yi gösteren tarafa bırakılıyor.
      title: typeof title === "string" && title.trim() ? title : "",
    };
  });
}

/* ------------------------------------------------------- sürüm geçmişi */

/**
 * Sürüm geçmişi — sitenin eski hâllerine dönmek için.
 *
 * Her site kendi anahtarında (kiln:gecmis:<id>), sitelerin haritasından
 * AYRI: geçmiş büyüyüp kotaya takılırsa asıl kayıt etkilenmesin. Geçmiş
 * yazılamazsa en eski sürümler atılıp yeniden deneniyor, olmazsa geçmiş
 * sessizce eksik kalıyor; sitenin kendisi her zaman önce yazılıyor.
 *
 * Ne zaman sürüm alınıyor: kayıt bir hâlin ÜZERİNE yazarken, son sürümden
 * bu yana SURUM_ARALIGI geçtiyse, üzerine yazılan hâl geçmişe giriyor.
 * Böylece her oturumun başındaki hâl ("dünkü hâli") ve uzun bir oturumda
 * on dakikada bir ara hâl kalıyor; her tuş vuruşu sürüm olmuyor. Sürümün
 * zamanı o hâlin KAYDEDİLDİĞİ an. Kullanıcı ayrıca adlı sürüm alabiliyor
 * ve bir sürüme dönmeden önce o anki hâl de geçmişe ekleniyor; dönüş de
 * geri alınabiliyor.
 *
 * Görseller sürümde de başvuru olarak duruyor (kiln-img:…); görsel bakımı
 * geçmişteki başvuruları kullanılıyor sayıyor.
 */
const HISTORY_PREFIX = "kiln:gecmis:";
/** İki otomatik sürüm arası en az bu kadar. */
export const VERSION_INTERVAL = 10 * 60 * 1000;
/** Site başına en çok bu kadar sürüm. */
export const VERSION_LIMIT = 30;

/**
 * Neden alındı: otomatik, kullanıcı adlandırdı, bir sürüme dönmeden önce,
 * sıfırdan başlamadan önce, sayfa ya da kendi bloğu silinmeden önce.
 * Son üçü, on dakika dolmadan yapılan büyük bir değişikliği de geri
 * alınabilir kılıyor.
 */
export type VersionKind = "auto" | "named" | "restore" | "reset" | "delete";
const KINDS: readonly VersionKind[] = ["auto", "named", "restore", "reset", "delete"];

/**
 * History written by older versions used Turkish keys and kind names.
 * They are read here and turned into the current shape, so earlier
 * versions stay in the History panel.
 */
const LEGACY_KINDS: Record<string, VersionKind> = {
  oto: "auto",
  adli: "named",
  donus: "restore",
  sifirlama: "reset",
  silme: "delete",
};

function upgradeVersionRecord(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const r = raw as Record<string, unknown>;
  if (!("zaman" in r) && !("kayit" in r) && !(typeof r.kind === "string" && r.kind in LEGACY_KINDS)) return raw;
  const kind = (r.kind ?? r.tur) as string | undefined;
  return {
    time: r.time ?? r.zaman,
    kind: (kind && LEGACY_KINDS[kind]) || kind,
    ...((r.name ?? r.ad) !== undefined ? { name: r.name ?? r.ad } : {}),
    record: r.record ?? r.kayit,
  };
}

type VersionRecord = { time: number; kind: VersionKind; name?: string; record: unknown };
type VersionHistory = { versions: VersionRecord[] };

export type VersionSummary = {
  time: number;
  kind: VersionKind;
  name?: string;
  title: string;
  page: number;
  block: number;
};

function historyKeys(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const k = window.localStorage.key(i);
    if (k?.startsWith(HISTORY_PREFIX)) keys.push(k);
  }
  return keys;
}

function readHistory(id: string): VersionHistory {
  try {
    const raw = JSON.parse(window.localStorage.getItem(`${HISTORY_PREFIX}${id}`) ?? "null") as
      | (Partial<VersionHistory> & { surumler?: unknown[] })
      | null;
    if (!raw || typeof raw !== "object") return { versions: [] };
    const list = Array.isArray(raw.versions) ? raw.versions : Array.isArray(raw.surumler) ? raw.surumler : [];
    const versions = list
      .map(upgradeVersionRecord)
      .filter(
        (s): s is VersionRecord =>
          !!s && typeof s === "object" && typeof (s as VersionRecord).time === "number" && "record" in s,
      );
    return { versions };
  } catch {
    // Unreadable history counts as empty; it never blocks saving the site.
    return { versions: [] };
  }
}

/**
 * Sınırı aşan geçmişi seyreltir. Önce adsız sürümler gidiyor; aynı günden
 * birden çok sürüm varsa o günün en eskisi, yoksa en eski sürüm. Her günün
 * en az bir hâli uzun süre kalıyor: "geçen haftaki hâli" de bulunabiliyor.
 */
export function thinHistory<T extends { time: number; kind: VersionKind }>(versions: T[], limit = VERSION_LIMIT): T[] {
  const list = [...versions].sort((a, b) => b.time - a.time);
  const day = (t: number) => new Date(t).toDateString();
  while (list.length > limit) {
    const unnamed = list.filter((s) => s.kind !== "named");
    const candidate = unnamed.length ? unnamed : list;
    const counter = new Map<string, number>();
    for (const s of candidate) counter.set(day(s.time), (counter.get(day(s.time)) ?? 0) + 1);
    // Liste yeniden eskiye; sondan aranınca en eski bulunuyor.
    const crowded = [...candidate].reverse().find((s) => (counter.get(day(s.time)) ?? 0) > 1);
    const toDiscard = crowded ?? candidate[candidate.length - 1];
    list.splice(list.indexOf(toDiscard), 1);
  }
  return list;
}

/** Geçmişi yazar; kota dolarsa en eski sürümleri atıp yeniden dener. */
function writeHistory(id: string, history: VersionHistory): boolean {
  let versions = thinHistory(history.versions);
  for (;;) {
    try {
      window.localStorage.setItem(`${HISTORY_PREFIX}${id}`, JSON.stringify({ ...history, versions }));
      return true;
    } catch (err) {
      if (!isQuotaError(err) || !versions.length) {
        console.warn("[storage] sürüm geçmişi yazılamadı", err);
        return false;
      }
      versions = versions.slice(0, -1);
    }
  }
}

/**
 * Her kayıtta okunan küçük özet, geçmişin kendisinden ayrı anahtarda:
 * sürüm alınmayacak kayıtlarda (çoğu) otuz sürümlük geçmiş okunmuyor.
 */
const HISTORY_SUMMARY_PREFIX = "kiln:gecmis-ozet:";
type HistorySummary = { lastSaved?: number; lastVersion?: number };

function readSummary(id: string): HistorySummary {
  try {
    const o = JSON.parse(window.localStorage.getItem(`${HISTORY_SUMMARY_PREFIX}${id}`) ?? "null") as
      | (HistorySummary & { sonKayit?: unknown; sonSurum?: unknown })
      | null;
    // sonKayit / sonSurum: keys written by older versions.
    const lastSaved = o?.lastSaved ?? o?.sonKayit;
    const lastVersion = o?.lastVersion ?? o?.sonSurum;
    return {
      lastSaved: typeof lastSaved === "number" ? lastSaved : undefined,
      lastVersion: typeof lastVersion === "number" ? lastVersion : undefined,
    };
  } catch {
    return {};
  }
}

function writeSummary(id: string, summary: HistorySummary): void {
  try {
    window.localStorage.setItem(`${HISTORY_SUMMARY_PREFIX}${id}`, JSON.stringify(summary));
  } catch {
    // Yazılamazsa bir sonraki kayıt geçmişi yeniden değerlendirir; zararı yok.
  }
}

/** Aynı anda alınan iki sürüm aynı zamanı taşımasın: zaman sürümün kimliği. */
function uniqueTimestamp(versions: VersionRecord[], time: number): number {
  let z = time;
  while (versions.some((s) => s.time === z)) z += 1;
  return z;
}

/** Kayıt sonrası: üzerine yazılan hâl gerekiyorsa geçmişe giriyor. */
function addToHistory(id: string, prev: unknown, updated: unknown, now = Date.now()): void {
  try {
    const summary = readSummary(id);
    const isDue = summary.lastVersion === undefined || now - summary.lastVersion >= VERSION_INTERVAL;
    if (isDue && prev !== undefined) {
      const prevText = JSON.stringify(prev);
      if (prevText !== JSON.stringify(updated)) {
        const history = readHistory(id);
        const last = history.versions[0];
        // Son sürümle aynı hâl yeniden girmiyor (ör. sürüme dönülüp hemen düzenlendi).
        if (!last || JSON.stringify(last.record) !== prevText) {
          const time = uniqueTimestamp(history.versions, summary.lastSaved ?? now);
          history.versions.unshift({ time, kind: "auto", record: prev });
          writeHistory(id, history);
        }
        summary.lastVersion = now;
      }
    }
    summary.lastSaved = now;
    writeSummary(id, summary);
  } catch (err) {
    console.warn("[storage] sürüm geçmişi güncellenemedi", err);
  }
}

/** Kayıttaki site için sayfa ve (ortak bloklar bir kez) blok sayısı. */
function summarize(record: unknown): { title: string; page: number; block: number } {
  const k = record as { meta?: { title?: unknown }; pages?: { nodes?: { id?: unknown }[] }[] } | null;
  const pages = Array.isArray(k?.pages) ? k.pages : [];
  const ids = new Set<unknown>();
  for (const p of pages) for (const n of Array.isArray(p?.nodes) ? p.nodes : []) ids.add(n?.id);
  const title = k?.meta?.title;
  return { title: typeof title === "string" ? title : "", page: pages.length, block: ids.size };
}

/** Sitenin sürümleri, yeniden eskiye. */
export function listVersions(id: string): VersionSummary[] {
  if (!available()) return [];
  return readHistory(id).versions.map((s) => ({
    time: s.time,
    kind: KINDS.includes(s.kind) ? s.kind : "auto",
    name: typeof s.name === "string" && s.name.trim() ? s.name : undefined,
    ...summarize(s.record),
  }));
}

/**
 * Sitenin şu anki kayıtlı hâlini geçmişe ekler: kullanıcının adlı sürümü
 * ya da bir sürüme dönmeden önceki hâl. Kayıt yoksa (hiç kaydedilmemiş
 * site) false.
 */
export function takeVersion(id: string, kind: Exclude<VersionKind, "auto">, name?: string): boolean {
  if (!available()) return false;
  const record = readAll()[id];
  if (record === undefined) return false;
  const history = readHistory(id);
  const cleanName = name?.trim().slice(0, 60) || undefined;
  const last = history.versions[0];
  if (last && last.kind === kind && last.name === cleanName && JSON.stringify(last.record) === JSON.stringify(record)) {
    return true;
  }
  const now = Date.now();
  history.versions.unshift({ time: uniqueTimestamp(history.versions, now), kind, name: cleanName, record });
  if (!writeHistory(id, history)) return false;
  // Hemen ardından gelen kayıt aynı hâli bir de otomatik sürüm olarak eklemesin.
  writeSummary(id, { ...readSummary(id), lastVersion: now });
  return true;
}

/**
 * Bir sürümün sitesi; şemadan geçmezse null. Görseller başvuru olarak
 * dönüyor, gösterecek olan gorselleriYukle'yi bekliyor. Kimlik her zaman
 * sitenin kendi kimliği: sürüm başka bir kayıt açmıyor.
 */
export function versionSite(id: string, time: number): Site | null {
  if (!available()) return null;
  const version = readHistory(id).versions.find((s) => s.time === time);
  if (!version) return null;
  const result = SiteSchema.safeParse(version.record);
  if (!result.success) {
    console.warn("[storage] sürüm şemadan geçmedi", result.error.issues);
    return null;
  }
  return { ...result.data, id };
}

/** Bir sürümü geçmişten siler. */
export function deleteVersion(id: string, time: number): boolean {
  if (!available()) return false;
  const history = readHistory(id);
  const remaining = history.versions.filter((s) => s.time !== time);
  if (remaining.length === history.versions.length) return true;
  return writeHistory(id, { ...history, versions: remaining });
}

/* ---------------------------------------------------- editör tercihleri */

/**
 * Dil tercihi site verisi değil, tarayıcı tercihi: indirilen repo editörün
 * hangi dilde kullanıldığını bilmez. Yine de buraya yazılıyor çünkü
 * "localStorage" kelimesi uygulamanın geri kalanında geçmemeli — sınır bu
 * dosya. Site API'si (loadSite/saveSite/listSites) değişmedi.
 */
const LANG_KEY = "kiln:lang";

export function loadLang(): string | null {
  if (!available()) return null;
  try {
    return window.localStorage.getItem(LANG_KEY);
  } catch {
    return null;
  }
}

export function saveLang(lang: string): void {
  if (!available()) return;
  try {
    window.localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Tercih kaydedilemezse çalışmaya devam: oturum boyunca bellekte durur.
  }
}

/** İkinci sekme uyarısı ve harici değişiklikler için ham anahtar. */
export const SITES_STORAGE_KEY = SITES_KEY;

/**
 * Başka sekmenin depo yazması bu siteyi değiştirdi mi?
 *
 * İkinci sekme uyarısı anahtar düzeyinde dinliyordu: iki sekmede FARKLI
 * siteler düzenlenirken de çıkıyordu, oysa her kayıt yazmadan önce depoyu
 * yeniden okuduğu için bunlar birbirini ezmiyor. Yalnızca açık sitenin
 * kaydı değiştiyse uyarı anlamlı. Okunamayan değer ihtiyatla "değişti" sayılır.
 */
export function siteChanged(id: string, old: string | null, updated: string | null): boolean {
  const parse = (raw: string | null): unknown => {
    if (!raw) return undefined;
    const map: unknown = JSON.parse(raw);
    return map && typeof map === "object" ? (map as Record<string, unknown>)[id] : undefined;
  };
  try {
    return JSON.stringify(parse(old)) !== JSON.stringify(parse(updated));
  } catch {
    return true;
  }
}

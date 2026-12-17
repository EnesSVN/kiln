import {
  REF_ONEK,
  dizeleriTopla,
  gomuluMu,
  gorselDepola,
  gorselleriCoz,
  kaydaHazirla,
  kullanilmayanlariSil,
  refMi,
} from "./image-store";
import { SiteSchema } from "./schema";
import type { Site } from "./types";
import { yeniKimlik } from "./kimlik";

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
const depoKapali = () => typeof window !== "undefined" && !available();

/** Okunamayan depo yazılmadan önce buraya, zaman damgasıyla kopyalanıyor. */
const YEDEK_ONEK = "kiln:sites:bozuk:";

/**
 * Depo okunuyor. Ayrıştırılamayan depo `bozuk` alanında ham metin olarak
 * dönüyor; kayıtlar o durumda boş.
 *
 * Bozuk depo yalnızca boş sayılıyordu: ilk kayıt öteki bütün sitelerin
 * baytını eziyor, görsel bakımı ise hiçbir kayıtta başvuru göremeyip
 * IndexedDB'deki bütün görselleri siliyordu.
 */
function depoyuOku(): { kayitlar: Record<string, unknown>; bozuk: string | null } {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(SITES_KEY);
    if (!raw) return { kayitlar: {}, bozuk: null };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { kayitlar: {}, bozuk: raw };
    }
    return { kayitlar: parsed as Record<string, unknown>, bozuk: null };
  } catch {
    // Bozuk JSON kullanıcıyı kilitlemesin: editör boş siteyle açılıyor.
    return { kayitlar: {}, bozuk: raw };
  }
}

function readRaw(): Record<string, unknown> {
  return depoyuOku().kayitlar;
}

function yedekAnahtarlari(): string[] {
  const anahtarlar: string[] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const k = window.localStorage.key(i);
    if (k?.startsWith(YEDEK_ONEK)) anahtarlar.push(k);
  }
  return anahtarlar;
}

/**
 * Depo bozuksa ham metni yedek anahtarına kopyalar; yazmadan önce çağrılır.
 * Yedeklenemezse false: çağıran depoyu EZMEMELİ.
 */
function bozuguYedekle(): boolean {
  const { bozuk } = depoyuOku();
  if (bozuk === null) return true;
  try {
    // Aynı metin zaten yedeklendiyse (ör. önceki yazma kotaya takıldı) yeniden yazma.
    if (yedekAnahtarlari().some((k) => window.localStorage.getItem(k) === bozuk)) return true;
    window.localStorage.setItem(`${YEDEK_ONEK}${Date.now()}`, bozuk);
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
  if (depoyuOku().bozuk !== null) {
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
        typeof site.id === "string" && site.id ? site.id : yeniKimlik();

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
export type BozukKayit = {
  /**
   * Şemadan geçmeyen ham nesne — indirilebilsin, onarılabilsin diye
   * saklanıyor. `depo` türünde depo metninin kendisi (JSON değil).
   */
  ham: unknown;
  /** "meta.title: Too big…" gibi, kullanıcıya gösterilecek kadar kısa. */
  sorunlar: string[];
  /**
   * site: tek bir site şemadan geçmedi (onarılabilir).
   * depo: bütün depo okunamadı (yalnızca indirilebilir).
   */
  tur: "site" | "depo";
  /** Bozuk sitenin kimliği; onarılınca aynı kimlikle kaydediliyor. */
  id?: string;
};

function sorunSatirlari(issues: { path: PropertyKey[]; message: string }[]): string[] {
  return issues.map((i) => `${i.path.map(String).join(".") || "(kök)"}: ${i.message}`);
}

let sonBozukKayit: BozukKayit | null = null;

/** loadSite() ya da openSite() null döndüyse sebebini verir; sağlamsa null. */
export function bozukKayit(): BozukKayit | null {
  return sonBozukKayit;
}

/**
 * Geçerli siteyi döndürür. Kayıt yoksa ya da bozuksa null.
 * Şemadan geçmeyen veri ASLA döndürülmez — bozuk localStorage yüzünden
 * editör beyaz ekrana düşmesin. Ama sessizce de düşmez: bozukKayit()
 * ham veriyi ve gerekçeyi tutuyor.
 */
export function loadSite(): Site | null {
  sonBozukKayit = null;
  if (!available()) return null;

  const all = readAll();
  const { bozuk } = depoyuOku();
  if (bozuk !== null) {
    console.warn("[storage] site deposu okunamadı");
    sonBozukKayit = { ham: bozuk, sorunlar: [], tur: "depo" };
    return null;
  }
  const current = window.localStorage.getItem(CURRENT_KEY);
  const raw = current ? all[current] : undefined;
  if (raw === undefined) return null;

  const result = SiteSchema.safeParse(raw);
  if (!result.success) {
    const sorunlar = sorunSatirlari(result.error.issues);
    console.warn("[storage] kayıtlı site şemadan geçmedi", sorunlar);
    sonBozukKayit = { ham: raw, sorunlar, tur: "site", id: current ?? undefined };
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
export type StorageHata =
  | { anahtar: "storageQuota"; veri: { mb: string } }
  | { anahtar: "storageDenied" }
  | { anahtar: "storageDeleteFailed" }
  /** Depo okunamıyordu ve yedeklenemedi: üzerine yazılmadı. */
  | { anahtar: "storageCorrupt" };

export type SaveResult = { ok: true } | { ok: false; hata: StorageHata };

/**
 * Kota hatası mı?
 *
 * `instanceof DOMException` ile bakılıyordu; test bunun fazla dar olduğunu
 * gösterdi. Safari'nin özel gezinti modu gibi ortamlar farklı bir hata
 * sınıfı fırlatabiliyor — sınıfa değil ADA ve KODA bakmak daha sağlam.
 */
function kotaMi(err: unknown): boolean {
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
const sonSurum = new Map<string, Site>();
/** Son saveSite hangi siteyi geçerli yaptı — ilk kayıt kotaya takıldıysa
 *  geçerli işareti de yazılamamıştır; arka plan kaydı onu tamamlar. */
let sonGecerli: string | null = null;

type ArkaPlanDinleyici = (id: string, sonuc: SaveResult) => void;
const dinleyiciler = new Set<ArkaPlanDinleyici>();

/**
 * Görseller depoya yazıldıktan sonra yapılan ikinci kaydı dinler.
 *
 * İlk kayıt kotaya takıldıysa (büyük görsel henüz gömülüyken) ikinci kayıt
 * genelde başarılı olur; editör uyarıyı buradan kaldırıyor. Dönen fonksiyon
 * aboneliği bitirir.
 */
export function arkaPlanKaydiniDinle(fn: ArkaPlanDinleyici): () => void {
  dinleyiciler.add(fn);
  return () => {
    dinleyiciler.delete(fn);
  };
}

function yaz(site: Site, gecerliYap: boolean): SaveResult {
  if (!bozuguYedekle()) return { ok: false, hata: { anahtar: "storageCorrupt" } };
  const all = readAll();
  const { kayit, bekleyen } = kaydaHazirla(site);
  all[site.id] = kayit;

  if (bekleyen.length) arkaPlandaDepola(site.id, bekleyen);

  try {
    window.localStorage.setItem(SITES_KEY, JSON.stringify(all));
    if (gecerliYap) window.localStorage.setItem(CURRENT_KEY, site.id);
    return { ok: true };
  } catch (err) {
    console.error("[storage] kaydedilemedi", err);
    if (kotaMi(err)) {
      const mb = (JSON.stringify(all).length / 1024 / 1024).toFixed(1);
      return { ok: false, hata: { anahtar: "storageQuota", veri: { mb } } };
    }
    return { ok: false, hata: { anahtar: "storageDenied" } };
  }
}

function arkaPlandaDepola(id: string, bekleyen: string[]): void {
  void (async () => {
    const anahtarlar = await Promise.all(bekleyen.map(gorselDepola));
    // Hiçbiri yazılamadıysa (IndexedDB yok/bozuk) kayıt gömülü kalır; döngü yok.
    if (!anahtarlar.some(Boolean)) return;
    const guncel = sonSurum.get(id);
    if (!guncel) return;
    const sonuc = yaz(guncel, sonGecerli === id);
    for (const fn of dinleyiciler) fn(id, sonuc);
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
  if (depoKapali()) return { ok: false, hata: { anahtar: "storageDenied" } };
  if (!available()) return { ok: true };
  sonSurum.set(site.id, site);
  sonGecerli = site.id;
  return yaz(site, true);
}

/**
 * Kayıttaki görsel başvurularını IndexedDB'den geri getirir.
 *
 * loadSite/openSite senkron ve başvurulu siteyi döndürüyor; görselleri
 * görmek isteyen (editör, önizleme) bunu bekliyor. Bulunamayan görsel
 * başvuru olarak kalır, sayısı `eksik`te.
 */
export async function gorselleriYukle(site: Site): Promise<{ site: Site; eksik: number }> {
  const { deger, eksik } = await gorselleriCoz(site);
  return { site: deger, eksik };
}

/** Sitede geri getirilememiş görsel başvurusu sayısı (export öncesi denetim). */
export function cozulmemisGorsel(site: Site): number {
  return dizeleriTopla(site, refMi).length;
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
export async function gorselBakimi(): Promise<{ tasinan: number; silinen: number }> {
  if (!available()) return { tasinan: 0, silinen: 0 };
  // Okunamayan depoda hangi görselin kullanıldığı bilinemez: hiçbirine dokunma.
  if (depoyuOku().bozuk !== null) return { tasinan: 0, silinen: 0 };

  const gomulu = dizeleriTopla(readAll(), gomuluMu);
  let tasinan = 0;
  if (gomulu.length) {
    const sonuc = await Promise.all(gomulu.map(gorselDepola));
    tasinan = sonuc.filter(Boolean).length;
    if (tasinan) {
      // Yazmadan hemen önce YENİDEN oku: bekleme sırasında editör kaydetmiş olabilir.
      const { kayit } = kaydaHazirla(readAll());
      try {
        if (depoyuOku().bozuk !== null) throw new Error("depo okunamıyor");
        window.localStorage.setItem(SITES_KEY, JSON.stringify(kayit));
      } catch (err) {
        console.warn("[storage] görsel taşıma kaydı yazılamadı", err);
        tasinan = 0;
      }
    }
  }

  const silinen = await kullanilmayanlariSil(() => {
    // null: depo bu arada okunamaz oldu, silme yapılmasın.
    if (depoyuOku().bozuk !== null) return null;
    const anahtarlar = new Set<string>();
    for (const ref of dizeleriTopla(readAll(), refMi)) anahtarlar.add(ref.slice(REF_ONEK.length));
    // Yedeklenen bozuk depolardaki başvurular da kullanılıyor sayılır:
    // kurtarılınca görselleri yerinde olsun.
    const desen = new RegExp(`${REF_ONEK}([0-9a-z]+)`, "g");
    for (const k of yedekAnahtarlari()) {
      for (const m of (window.localStorage.getItem(k) ?? "").matchAll(desen)) anahtarlar.add(m[1]);
    }
    return anahtarlar;
  });

  return { tasinan, silinen };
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

  sonBozukKayit = null;
  const result = SiteSchema.safeParse(raw);
  if (!result.success) {
    console.warn("[storage] kayıt şemadan geçmedi", result.error.issues);
    // Açılıştaki şeritle aynı bilgi: editör menüden açılan bozuk siteyi de
    // indirtebilsin, onarabilsin.
    sonBozukKayit = { ham: raw, sorunlar: sorunSatirlari(result.error.issues), tur: "site", id };
    return null;
  }
  sonGecerli = id;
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
  sonSurum.delete(id);
  if (sonGecerli === id) sonGecerli = null;

  try {
    window.localStorage.setItem(SITES_KEY, JSON.stringify(all));
    if (window.localStorage.getItem(CURRENT_KEY) === id) {
      window.localStorage.removeItem(CURRENT_KEY);
    }
    return { ok: true };
  } catch (err) {
    console.error("[storage] silinemedi", err);
    return { ok: false, hata: { anahtar: "storageDeleteFailed" } };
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
export function siteDegistiMi(id: string, eski: string | null, yeni: string | null): boolean {
  const al = (ham: string | null): unknown => {
    if (!ham) return undefined;
    const harita: unknown = JSON.parse(ham);
    return harita && typeof harita === "object" ? (harita as Record<string, unknown>)[id] : undefined;
  };
  try {
    return JSON.stringify(al(eski)) !== JSON.stringify(al(yeni));
  } catch {
    return true;
  }
}

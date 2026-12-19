import type { Site, SiteNode } from "./types";

/**
 * Blok verisini bloğun varsayılanlarına göre onarır. STUDIO'YA AİT, çıktıya
 * gitmez.
 *
 * Şema bir bloğun props'una bakmıyor (z.record(unknown)): her blok kendi
 * şeklini taşıyor. İçe aktarılan ya da elle düzenlenen bir JSON'da
 * `"items": "metin"` ya da `null` gelince blok `.map` ile çöküyor, eksik
 * anahtar ise tuvalde görünmüyor (Puck varsayılanla birleştiriyor) ama
 * önizlemeyi ve indirilen projenin build'ini düşürüyordu.
 *
 * Kural: varsayılanda olan her anahtar için değerin TÜRÜ varsayılanınkine
 * uymalı. Türü yanlış ya da null olan değer varsayılanla değişir (liste ise
 * boş listeyle). Hiç yazılmamış anahtara dokunulmaz (bloklar yokluğu
 * "gösterme" diye okuyor); yalnızca liste ve alt nesne boş değerle dolar. Dizi öğeleri nesne olmalı; bütün örnek
 * öğelerde ortak alanlar eksikse boş değerle doldurulur (örnek metinle
 * değil). Varsayılanda olmayan anahtarlara dokunulmaz.
 *
 * Hiçbir şey değişmediyse AYNI nesne döner: çağıran kimlik karşılaştırmasıyla
 * kayda gerek olup olmadığını anlıyor.
 */

type Value = unknown;
type JsonObject = Record<string, Value>;

const isPlainObject = (v: Value): v is JsonObject =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const clone = <T>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T));

/** Varsayılanın türünde boş değer: metin "", sayı 0, dizi [], nesne alanları boş. */
function empty(sample: Value): Value {
  if (Array.isArray(sample)) return [];
  if (isPlainObject(sample)) return Object.fromEntries(Object.entries(sample).map(([k, v]) => [k, empty(v)]));
  if (typeof sample === "number") return 0;
  if (typeof sample === "boolean") return false;
  return "";
}

/**
 * Dizi öğelerinin kalıbı: varsayılan öğelerin HEPSİNDE geçen alanlar.
 * Yalnızca bazı öğelerde olan alan (fiyatta `period` gibi) isteğe bağlı
 * sayılıyor; olmayan öğeye eklenmiyor.
 */
function itemTemplate(sample: Value[]): JsonObject | null {
  if (!sample.length || !sample.every(isPlainObject)) return null;
  const [first, ...otherPage] = sample as JsonObject[];
  return Object.fromEntries(Object.entries(first).filter(([k]) => otherPage.every((o) => k in o)));
}

/**
 * Tek değer: türü uyuyorsa (ve içi onarıldıysa) onu, uymuyorsa `yedek`i
 * döndürür. `null` türü yanlış değer sayılıyor; hiç olmayan değer (undefined)
 * `eksik`e soruluyor.
 */
function value(v: Value, sample: Value, backup: () => Value, missing: () => Value): Value {
  if (sample === undefined || sample === null) return v;
  if (v === undefined) return missing();
  if (v === null) return backup();

  if (Array.isArray(sample)) {
    if (!Array.isArray(v)) return backup();
    const itemSample = itemTemplate(sample);
    if (!itemSample) return v;
    // Nesne olmayan öğe atılır; nesne öğelerin eksik alanı boş değerle dolar.
    let changed = false;
    const updated: Value[] = [];
    for (const item of v) {
      if (!isPlainObject(item)) {
        changed = true;
        continue;
      }
      const fill = (k: string) => empty(itemSample[k]);
      const repairedSite = obj(item, itemSample, fill, fill);
      if (repairedSite !== item) changed = true;
      updated.push(repairedSite);
    }
    return changed ? updated : v;
  }

  if (isPlainObject(sample)) {
    if (!isPlainObject(v)) return backup();
    return obj(v, sample, withDefault(sample), missingField);
  }

  // Duyarlı değer ({ base, md?, lg? }, lib/types.ts · Responsive) düz
  // varsayılanın yerine geçebilir; base'in türü uyuyorsa dokunulmaz.
  if ((typeof sample === "number" || typeof sample === "string") && isPlainObject(v) && typeof v.base === typeof sample) {
    return v;
  }
  if (typeof sample === "string") {
    if (typeof v === "string") return v;
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
    return backup();
  }
  if (typeof sample === "number") return typeof v === "number" && Number.isFinite(v) ? v : backup();
  if (typeof sample === "boolean") return typeof v === "boolean" ? v : backup();
  return v;
}

/**
 * Hiç yazılmamış alan olduğu gibi kalır: bloklar bunu "yok" diye okuyor
 * (çapasız bölüm, boş metin). Varsayılanla doldurmak kullanıcının hiç
 * eklemediği örnek metni sayfasına koyardı. İstisna liste ve alt nesne:
 * yoklukları `.map` ya da `contact.phone` gibi bir okumada çöküyor. Onlar
 * BOŞ değerle doluyor (boş liste; alanları boş metin olan nesne). Bloklar
 * boş metni de "yok" diye okuduğu için görünen sayfa değişmiyor.
 */
function missingField(k: string, sample: JsonObject): Value {
  const o = sample[k];
  return Array.isArray(o) || isPlainObject(o) ? empty(o) : undefined;
}

/**
 * Türü bozuk alanın yerine geçen değer: varsayılanın kopyası. Liste ise boş
 * liste; örnek öğeler ("Sorunuz buraya") kullanıcının sayfasına girmesin.
 */
const withDefault = (sample: JsonObject) => (k: string) => (Array.isArray(sample[k]) ? [] : clone(sample[k]));

/** Nesnenin varsayılanda geçen her anahtarını onarır; değişmediyse aynı nesne. */
function obj(
  v: JsonObject,
  sample: JsonObject,
  backup: (k: string) => Value,
  missing: (k: string, sample: JsonObject) => Value,
): JsonObject {
  let result: JsonObject | null = null;
  for (const [k, o] of Object.entries(sample)) {
    const updated = value(v[k], o, () => backup(k), () => missing(k, sample));
    if (updated !== v[k]) {
      result ??= { ...v };
      result[k] = updated;
    }
  }
  return result ?? v;
}

/** Tek bloğun props'u. Varsayılanı bilinmeyen blok olduğu gibi kalır. */
export function propsOnar(props: JsonObject, fallback: JsonObject | undefined): JsonObject {
  if (!fallback) return props;
  const base = isPlainObject(props) ? props : {};
  const result = obj(base, fallback, withDefault(fallback), missingField);
  return result === base && base === props ? props : result;
}

/**
 * Sitenin bütün sayfalarındaki blokları onarır. `varsayilanlar` blok tipine
 * göre defaultProps döndürür (editörde Puck config'inden).
 */
export function repairBlocks(site: Site, defaults: (type: string) => JsonObject | undefined): Site {
  let pagesChanged = false;
  const pages = site.pages.map((p) => {
    let changed = false;
    const nodes = p.nodes.map((n): SiteNode => {
      const props = propsOnar(n.props, defaults(n.type));
      if (props === n.props) return n;
      changed = true;
      return { ...n, props };
    });
    if (!changed) return p;
    pagesChanged = true;
    return { ...p, nodes };
  });
  return pagesChanged ? { ...site, pages } : site;
}

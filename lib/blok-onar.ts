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

type Deger = unknown;
type Nesne = Record<string, Deger>;

const duzNesne = (v: Deger): v is Nesne =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const kopya = <T>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T));

/** Varsayılanın türünde boş değer: metin "", sayı 0, dizi [], nesne alanları boş. */
function bos(ornek: Deger): Deger {
  if (Array.isArray(ornek)) return [];
  if (duzNesne(ornek)) return Object.fromEntries(Object.entries(ornek).map(([k, v]) => [k, bos(v)]));
  if (typeof ornek === "number") return 0;
  if (typeof ornek === "boolean") return false;
  return "";
}

/**
 * Dizi öğelerinin kalıbı: varsayılan öğelerin HEPSİNDE geçen alanlar.
 * Yalnızca bazı öğelerde olan alan (fiyatta `period` gibi) isteğe bağlı
 * sayılıyor; olmayan öğeye eklenmiyor.
 */
function ogeKalibi(ornek: Deger[]): Nesne | null {
  if (!ornek.length || !ornek.every(duzNesne)) return null;
  const [ilk, ...diger] = ornek as Nesne[];
  return Object.fromEntries(Object.entries(ilk).filter(([k]) => diger.every((o) => k in o)));
}

/**
 * Tek değer: türü uyuyorsa (ve içi onarıldıysa) onu, uymuyorsa `yedek`i
 * döndürür. `null` türü yanlış değer sayılıyor; hiç olmayan değer (undefined)
 * `eksik`e soruluyor.
 */
function deger(v: Deger, ornek: Deger, yedek: () => Deger, eksik: () => Deger): Deger {
  if (ornek === undefined || ornek === null) return v;
  if (v === undefined) return eksik();
  if (v === null) return yedek();

  if (Array.isArray(ornek)) {
    if (!Array.isArray(v)) return yedek();
    const ogeOrnegi = ogeKalibi(ornek);
    if (!ogeOrnegi) return v;
    // Nesne olmayan öğe atılır; nesne öğelerin eksik alanı boş değerle dolar.
    let degisti = false;
    const yeni: Deger[] = [];
    for (const oge of v) {
      if (!duzNesne(oge)) {
        degisti = true;
        continue;
      }
      const doldur = (k: string) => bos(ogeOrnegi[k]);
      const onarilan = nesne(oge, ogeOrnegi, doldur, doldur);
      if (onarilan !== oge) degisti = true;
      yeni.push(onarilan);
    }
    return degisti ? yeni : v;
  }

  if (duzNesne(ornek)) {
    if (!duzNesne(v)) return yedek();
    return nesne(v, ornek, varsayilanla(ornek), eksikAlan);
  }

  // Duyarlı değer ({ base, md?, lg? }, lib/types.ts · Responsive) düz
  // varsayılanın yerine geçebilir; base'in türü uyuyorsa dokunulmaz.
  if ((typeof ornek === "number" || typeof ornek === "string") && duzNesne(v) && typeof v.base === typeof ornek) {
    return v;
  }
  if (typeof ornek === "string") {
    if (typeof v === "string") return v;
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
    return yedek();
  }
  if (typeof ornek === "number") return typeof v === "number" && Number.isFinite(v) ? v : yedek();
  if (typeof ornek === "boolean") return typeof v === "boolean" ? v : yedek();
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
function eksikAlan(k: string, ornek: Nesne): Deger {
  const o = ornek[k];
  return Array.isArray(o) || duzNesne(o) ? bos(o) : undefined;
}

/**
 * Türü bozuk alanın yerine geçen değer: varsayılanın kopyası. Liste ise boş
 * liste; örnek öğeler ("Sorunuz buraya") kullanıcının sayfasına girmesin.
 */
const varsayilanla = (ornek: Nesne) => (k: string) => (Array.isArray(ornek[k]) ? [] : kopya(ornek[k]));

/** Nesnenin varsayılanda geçen her anahtarını onarır; değişmediyse aynı nesne. */
function nesne(
  v: Nesne,
  ornek: Nesne,
  yedek: (k: string) => Deger,
  eksik: (k: string, ornek: Nesne) => Deger,
): Nesne {
  let sonuc: Nesne | null = null;
  for (const [k, o] of Object.entries(ornek)) {
    const yeni = deger(v[k], o, () => yedek(k), () => eksik(k, ornek));
    if (yeni !== v[k]) {
      sonuc ??= { ...v };
      sonuc[k] = yeni;
    }
  }
  return sonuc ?? v;
}

/** Tek bloğun props'u. Varsayılanı bilinmeyen blok olduğu gibi kalır. */
export function propsOnar(props: Nesne, varsayilan: Nesne | undefined): Nesne {
  if (!varsayilan) return props;
  const temel = duzNesne(props) ? props : {};
  const sonuc = nesne(temel, varsayilan, varsayilanla(varsayilan), eksikAlan);
  return sonuc === temel && temel === props ? props : sonuc;
}

/**
 * Sitenin bütün sayfalarındaki blokları onarır. `varsayilanlar` blok tipine
 * göre defaultProps döndürür (editörde Puck config'inden).
 */
export function bloklariOnar(site: Site, varsayilanlar: (tip: string) => Nesne | undefined): Site {
  let sayfalarDegisti = false;
  const pages = site.pages.map((p) => {
    let degisti = false;
    const nodes = p.nodes.map((n): SiteNode => {
      const props = propsOnar(n.props, varsayilanlar(n.type));
      if (props === n.props) return n;
      degisti = true;
      return { ...n, props };
    });
    if (!degisti) return p;
    sayfalarDegisti = true;
    return { ...p, nodes };
  });
  return sayfalarDegisti ? { ...site, pages } : site;
}

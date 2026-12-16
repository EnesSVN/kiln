/**
 * Kendi blokların — kullanıcının yazdığı React bileşenleri.
 *
 * Studio, dışa aktarma ve geri yükleme aynı kuralları okuyor; .mjs çünkü
 * lib/export-core.mjs düz JavaScript ve Node'da da koşuyor (verify).
 * pages-core.mjs ile aynı gerekçe: iki kopya sessizce ayrışır.
 *
 * Çıktı repo'suna GİTMEZ: hiçbir blok ya da şablon bunu import etmiyor.
 *
 * Bir kendi bloğu tek bir .tsx dosyası:
 *
 *   import { Reveal } from "@/lib/Reveal";
 *   export const label = "Duyuru kutusu";          // editördeki ad (isteğe bağlı)
 *   export const fields = { title: { type: "text", label: "Başlık" } };
 *   export const defaultProps = { title: "Merhaba" };
 *   export default function DuyuruKutusu({ title, animation }) { … }
 *
 * Bloğun tipi varsayılan dışa aktarılan fonksiyonun adı. Sitede
 * `site.custom` altında { name, source } olarak duruyor; indirilen
 * projede blocks/Custom/<Ad>.tsx dosyası, kaynak olduğu gibi.
 */

/** İndirilen projede kendi bloklarının klasörü. */
export const OZEL_KLASOR = "blocks/Custom";

/**
 * Kendi bloğunun import edebileceği modüller.
 *
 * Hepsi her indirmede çıktıya giden dosyalar (SHIPPED_LIB) ya da React:
 * başka bir şey import eden blok indirilen projede derlenmez. Editör aynı
 * modülleri kendi kopyalarıyla bağlıyor (lib/ozel-blok.ts).
 */
export const IZINLI_IMPORTLAR = [
  "react",
  "@/lib/Reveal",
  "@/lib/SplitText",
  "@/lib/Media",
  "@/lib/responsive",
  "@/lib/styles",
  "@/lib/block-text",
  "@/lib/types",
];

/** Sağ paneldeki alan türleri. image ve link Kiln'in kendi alanları. */
export const ALAN_TURLERI = [
  "text",
  "textarea",
  "number",
  "select",
  "radio",
  "image",
  "link",
  "array",
  "object",
];

/** Bir sitede en çok kaç kendi bloğu, bir bloğun kaynağı en çok kaç karakter. */
export const OZEL_SINIR = { adet: 20, boyut: 40000 };

/** Bloğun adı: büyük harfle başlayan, harf ve rakamdan oluşan bir ad. */
export const OZEL_AD_DESENI = /^[A-Z][A-Za-z0-9]{1,39}$/;

/** Blok dosyasının indirilen projedeki yolu. */
export function ozelBlokDosyasi(ad) {
  return `${OZEL_KLASOR}/${ad}.tsx`;
}

/** Yorumları at: yorumdaki örnek kod kural sayılmasın. Dizelere dokunmaz. */
function yorumsuz(src) {
  let cikti = "";
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    const s = src[i + 1];
    if (c === "/" && s === "*") {
      const son = src.indexOf("*/", i + 2);
      const bitis = son === -1 ? src.length : son + 2;
      // Satır sayısı korunsun: hata satırı doğru gösterilsin.
      cikti += src.slice(i, bitis).replace(/[^\n]/g, " ");
      i = bitis;
    } else if (c === "/" && s === "/" && src[i - 1] !== ":") {
      const son = src.indexOf("\n", i);
      const bitis = son === -1 ? src.length : son;
      cikti += " ".repeat(bitis - i);
      i = bitis;
    } else if (c === '"' || c === "'" || c === "`") {
      // Dizeyi olduğu gibi geç (içindeki // bir yorum değil).
      let j = i + 1;
      while (j < src.length && src[j] !== c) j += src[j] === "\\" ? 2 : 1;
      cikti += src.slice(i, j + 1);
      i = j + 1;
    } else {
      cikti += c;
      i += 1;
    }
  }
  return cikti;
}

/** Kaynaktaki konumun satır numarası (1'den). */
function satir(src, konum) {
  return src.slice(0, konum).split("\n").length;
}

/**
 * Bloğun adı: `export default function Ad`. Yoksa null.
 *
 * Varsayılan dışa aktarım ok fonksiyon ya da isimsiz olabilirdi; ad
 * bloğun tipi olduğu için (site.json'da "type") burada adlı fonksiyon
 * şartı var.
 */
export function ozelBlokAdi(source) {
  const m = /export\s+default\s+function\s+([A-Za-z_$][\w$]*)/.exec(yorumsuz(source ?? ""));
  return m ? m[1] : null;
}

/** `from "x"`, yan etkili `import "x"`, `import("x")` ve `require("x")`. */
function importlar(temiz) {
  const bulunan = [];
  const desenler = [
    /\bfrom\s*["']([^"']+)["']/g,
    /\bimport\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
    /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const d of desenler) {
    let m;
    while ((m = d.exec(temiz)) !== null) bulunan.push({ modul: m[1], konum: m.index });
  }
  return bulunan;
}

/**
 * resp(prop, "onek") kullanımları. Export bunlardan sitenin ürettiği
 * boşluk sınıflarını çıkarıyor (scripts/bundle.mjs · extractRespUsage ile
 * aynı biçim). Ayrıştırılamayan çağrı `hatali` listesine düşer.
 *
 * @param {string} source
 * @returns {{ kullanim: [string, string][], hatali: number[] }}
 */
export function ozelRespKullanimi(source) {
  const temiz = yorumsuz(source ?? "");
  /** @type {[string, string][]} */
  const kullanim = [];
  const bulunan = new Set();
  const kesin = /resp\(\s*([A-Za-z_$][\w$]*)\s*,\s*"([a-z][a-z-]*)"\s*\)/g;
  let m;
  while ((m = kesin.exec(temiz)) !== null) {
    bulunan.add(m.index);
    kullanim.push([m[1], m[2]]);
  }
  const hatali = [];
  const her = /\bresp\s*\(/g;
  while ((m = her.exec(temiz)) !== null) {
    if (!bulunan.has(m.index)) hatali.push(satir(temiz, m.index));
  }
  return { kullanim, hatali };
}

/**
 * Kaynağın kurallara uygunluğu. Çalıştırmadan, yalnızca metne bakarak.
 *
 * hatalar: blok kaydedilemez ve dışa aktarılamaz (indirilen proje
 * derlenmez ya da CLAUDE.md'nin kesin kuralını bozar).
 * uyarilar: blok çalışır ama Kiln'in kendi bloklarının uyduğu bir kurala
 * uymuyor (sabit renk, alt'sız görsel…). Kullanıcı bilerek seçebilir.
 *
 * Her madde { kod, ayrinti?, satir? }; metni arayüz kendi dilinde yazıyor.
 *
 * @param {string} source
 * @param {Iterable<string>} yerlesikAdlar Kiln'in kendi blok tipleri.
 */
export function ozelBlokDenetle(source, yerlesikAdlar = []) {
  const hatalar = [];
  const uyarilar = [];
  const kaynak = typeof source === "string" ? source : "";
  const temiz = yorumsuz(kaynak);

  if (kaynak.length > OZEL_SINIR.boyut) {
    hatalar.push({ kod: "cokBuyuk", ayrinti: String(OZEL_SINIR.boyut) });
  }

  const ad = ozelBlokAdi(kaynak);
  if (!ad) {
    hatalar.push({ kod: "adYok" });
  } else if (!OZEL_AD_DESENI.test(ad)) {
    hatalar.push({ kod: "adBicimi", ayrinti: ad });
  } else if (new Set(yerlesikAdlar).has(ad)) {
    hatalar.push({ kod: "adYerlesik", ayrinti: ad });
  }

  // İndirilen proje TypeScript strict: tipsiz parametre `next build`'i
  // düşürür (implicit any). Editör tam tip denetimi yapmıyor; en sık
  // düşülen bu hata burada yakalanıyor.
  const imza = /export\s+default\s+function\s+[A-Za-z_$][\w$]*\s*(?:<[^>]*>)?\s*\(/.exec(temiz);
  if (imza) {
    let derinlik = 1;
    let j = imza.index + imza[0].length;
    const bas = j;
    while (j < temiz.length && derinlik > 0) {
      if (temiz[j] === "(") derinlik += 1;
      else if (temiz[j] === ")") derinlik -= 1;
      j += 1;
    }
    const parametre = temiz.slice(bas, j - 1).trim();
    if (parametre && !parametre.includes(":")) {
      hatalar.push({ kod: "tipYok", satir: satir(temiz, imza.index) });
    }
  }

  // Kural 6: "use client" yalnızca Carousel ve mobil menüde.
  const yonerge = /^\s*["']use (client|server)["']/m.exec(temiz);
  if (yonerge) {
    hatalar.push({ kod: "useClient", ayrinti: `use ${yonerge[1]}`, satir: satir(temiz, yonerge.index) });
  }

  const izinli = new Set(IZINLI_IMPORTLAR);
  for (const { modul, konum } of importlar(temiz)) {
    if (modul === "react/jsx-runtime") continue;
    if (!izinli.has(modul)) hatalar.push({ kod: "importYasak", ayrinti: modul, satir: satir(temiz, konum) });
  }

  const resp = ozelRespKullanimi(kaynak);
  for (const s of resp.hatali) hatalar.push({ kod: "respBicimi", satir: s });

  // Kural 2: sabit renk yok, yalnızca tema değişkenleri.
  const renk = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\s*\(/.exec(temiz);
  if (renk) uyarilar.push({ kod: "sabitRenk", ayrinti: renk[0].replace(/\s*\($/, "("), satir: satir(temiz, renk.index) });

  // Kural 7: görselde alt ve loading="lazy" zorunlu. Media ikisini de kendisi basıyor.
  const imgDeseni = /<img\b[^>]*>/g;
  let img;
  while ((img = imgDeseni.exec(temiz)) !== null) {
    if (!/\balt\s*=/.test(img[0])) {
      uyarilar.push({ kod: "imgAlt", satir: satir(temiz, img.index) });
    }
    if (!/\bloading\s*=/.test(img[0])) {
      uyarilar.push({ kod: "imgLazy", satir: satir(temiz, img.index) });
    }
  }

  // Kural 4: içerik <Reveal> ile sarılır, animation prop'u ona gider.
  if (ad && !/<Reveal\b/.test(temiz)) uyarilar.push({ kod: "revealYok" });

  return { ad, hatalar, uyarilar };
}

/**
 * `fields` tanımının denetimi — derlenen modülün dışa aktardığı nesne.
 * Bilinmeyen tür, eksik seçenek gibi sorunları listeler.
 */
export function ozelAlanlariDenetle(fields) {
  const hatalar = [];
  if (fields === undefined) return hatalar;
  if (!fields || typeof fields !== "object" || Array.isArray(fields)) {
    hatalar.push({ kod: "alanlarNesneDegil" });
    return hatalar;
  }
  const gez = (alanlar, yol) => {
    for (const [anahtar, alan] of Object.entries(alanlar)) {
      const ad = yol ? `${yol}.${anahtar}` : anahtar;
      if (anahtar === "id" || anahtar === "lang") {
        hatalar.push({ kod: "alanAdiAyrilmis", ayrinti: ad });
        continue;
      }
      if (!alan || typeof alan !== "object" || !ALAN_TURLERI.includes(alan.type)) {
        hatalar.push({ kod: "alanTuru", ayrinti: `${ad}: ${alan?.type ?? "?"}` });
        continue;
      }
      if ((alan.type === "select" || alan.type === "radio") && !Array.isArray(alan.options)) {
        hatalar.push({ kod: "alanSecenek", ayrinti: ad });
      }
      if (alan.type === "array") {
        if (!alan.arrayFields || typeof alan.arrayFields !== "object") hatalar.push({ kod: "alanAlt", ayrinti: ad });
        else gez(alan.arrayFields, ad);
      }
      if (alan.type === "object") {
        if (!alan.objectFields || typeof alan.objectFields !== "object") hatalar.push({ kod: "alanAlt", ayrinti: ad });
        else gez(alan.objectFields, ad);
      }
    }
  };
  gez(fields, "");
  return hatalar;
}

/**
 * Sitenin kendi blokları ad -> kaynak. Kaynağın adı ile kaydın adı
 * uyuşmuyorsa kaynak kazanır: dosyadaki fonksiyonun adı bloğun tipi.
 */
export function ozelBloklar(site) {
  const harita = new Map();
  for (const b of site?.custom ?? []) {
    if (b && typeof b.source === "string") harita.set(ozelBlokAdi(b.source) ?? b.name, b.source);
  }
  return harita;
}

/**
 * İndirilen projenin blocks/Custom/*.tsx dosyalarından site.custom'ı
 * geri kurar (zip'ten geri yükleme). Ad dosyadaki fonksiyondan okunuyor;
 * fonksiyon adı olmayan dosya atlanır.
 *
 * @param {Array<{ yol: string, metin: string }>} dosyalar
 */
export function dosyalardanOzelBloklar(dosyalar) {
  const sonuc = [];
  for (const { yol, metin } of dosyalar) {
    if (!/(^|\/)blocks\/Custom\/[^/]+\.tsx$/.test(yol)) continue;
    const ad = ozelBlokAdi(metin);
    if (ad && OZEL_AD_DESENI.test(ad) && !sonuc.some((b) => b.name === ad)) {
      sonuc.push({ name: ad, source: metin });
    }
  }
  return sonuc.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Kaynaktaki Tailwind sınıf adayları. Editör yalnızca bunları derliyor;
 * indirilen projede Tailwind dosyanın kendisini zaten tarıyor.
 */
export function tailwindAdaylari(source) {
  return [...new Set((source ?? "").split(/[\s"'`{}()<>,;=]+/).filter((s) => s.length > 1 && s.length < 120))];
}

/** Bir kendi bloğunun sitede kaç kez kullanıldığı (bütün sayfalar). */
export function ozelBlokKullanimi(site, ad) {
  return (site?.pages ?? []).reduce((t, p) => t + p.nodes.filter((n) => n.type === ad).length, 0);
}

/**
 * Kendi bloğunu siteye yazar; site nesnesi değişmez, kopyası döner.
 *
 * eskiAd verilmiş ve kaynaktaki ad farklıysa blok yeniden adlandırılmış
 * demektir: o tipteki bütün düğümler yeni ada taşınır, içerik kaybolmaz.
 * Listedeki yeri korunur; yeni blok sona eklenir.
 */
export function ozelBlokuYaz(site, source, eskiAd) {
  const ad = ozelBlokAdi(source);
  if (!ad) throw new Error("ozelBlokuYaz: kaynakta `export default function Ad` yok");
  const liste = [...(site.custom ?? [])];
  const yer = liste.findIndex((b) => b.name === (eskiAd ?? ad));
  const kayit = { name: ad, source };
  if (yer === -1) liste.push(kayit);
  else liste[yer] = kayit;
  // Yeniden adlandırmada yeni ad zaten başka bir kayıttaysa o kayıt gider.
  const custom = liste.filter((b, i) => b.name !== ad || i === (yer === -1 ? liste.length - 1 : yer));

  const tasi = eskiAd && eskiAd !== ad;
  return {
    ...site,
    custom,
    pages: tasi
      ? site.pages.map((p) => ({
          ...p,
          nodes: p.nodes.map((n) => (n.type === eskiAd ? { ...n, type: ad } : n)),
        }))
      : site.pages,
  };
}

/** Kendi bloğunu ve sitedeki bütün kullanımlarını siler. */
export function ozelBlokuSil(site, ad) {
  const custom = (site.custom ?? []).filter((b) => b.name !== ad);
  return {
    ...site,
    custom: custom.length ? custom : undefined,
    pages: site.pages.map((p) => ({ ...p, nodes: p.nodes.filter((n) => n.type !== ad) })),
  };
}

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
export const CUSTOM_FOLDER = "blocks/Custom";

/**
 * Kendi bloğunun import edebileceği modüller.
 *
 * Hepsi her indirmede çıktıya giden dosyalar (SHIPPED_LIB) ya da React:
 * başka bir şey import eden blok indirilen projede derlenmez. Editör aynı
 * modülleri kendi kopyalarıyla bağlıyor (lib/custom-block.ts).
 */
export const ALLOWED_IMPORTS = [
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
export const FIELD_TYPES = [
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
export const CUSTOM_LIMIT = { count: 20, size: 40000 };

/** Bloğun adı: büyük harfle başlayan, harf ve rakamdan oluşan bir ad. */
export const CUSTOM_NAME_PATTERN = /^[A-Z][A-Za-z0-9]{1,39}$/;

/** Blok dosyasının indirilen projedeki yolu. */
export function customBlockFile(name) {
  return `${CUSTOM_FOLDER}/${name}.tsx`;
}

/** Yorumları at: yorumdaki örnek kod kural sayılmasın. Dizelere dokunmaz. */
function stripComments(src) {
  let output = "";
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    const s = src[i + 1];
    if (c === "/" && s === "*") {
      const last = src.indexOf("*/", i + 2);
      const end = last === -1 ? src.length : last + 2;
      // Satır sayısı korunsun: hata satırı doğru gösterilsin.
      output += src.slice(i, end).replace(/[^\n]/g, " ");
      i = end;
    } else if (c === "/" && s === "/" && src[i - 1] !== ":") {
      const last = src.indexOf("\n", i);
      const end = last === -1 ? src.length : last;
      output += " ".repeat(end - i);
      i = end;
    } else if (c === '"' || c === "'" || c === "`") {
      // Dizeyi olduğu gibi geç (içindeki // bir yorum değil).
      let j = i + 1;
      while (j < src.length && src[j] !== c) j += src[j] === "\\" ? 2 : 1;
      output += src.slice(i, j + 1);
      i = j + 1;
    } else {
      output += c;
      i += 1;
    }
  }
  return output;
}

/** Kaynaktaki konumun satır numarası (1'den). */
function line(src, position) {
  return src.slice(0, position).split("\n").length;
}

/**
 * Bloğun adı: `export default function Ad`. Yoksa null.
 *
 * Varsayılan dışa aktarım ok fonksiyon ya da isimsiz olabilirdi; ad
 * bloğun tipi olduğu için (site.json'da "type") burada adlı fonksiyon
 * şartı var.
 */
export function customBlockName(source) {
  const m = /export\s+default\s+function\s+([A-Za-z_$][\w$]*)/.exec(stripComments(source ?? ""));
  return m ? m[1] : null;
}

/** `from "x"`, yan etkili `import "x"`, `import("x")` ve `require("x")`. */
function importsOf(clean) {
  const found = [];
  const patterns = [
    /\bfrom\s*["']([^"']+)["']/g,
    /\bimport\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
    /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const d of patterns) {
    let m;
    while ((m = d.exec(clean)) !== null) found.push({ module: m[1], position: m.index });
  }
  return found;
}

/**
 * resp(prop, "onek") kullanımları. Export bunlardan sitenin ürettiği
 * boşluk sınıflarını çıkarıyor (scripts/bundle.mjs · extractRespUsage ile
 * aynı biçim). Ayrıştırılamayan çağrı `hatali` listesine düşer.
 *
 * @param {string} source
 * @returns {{ usage: [string, string][], failed: number[] }}
 */
export function customRespUsage(source) {
  const clean = stripComments(source ?? "");
  /** @type {[string, string][]} */
  const usage = [];
  const found = new Set();
  const strict = /resp\(\s*([A-Za-z_$][\w$]*)\s*,\s*"([a-z][a-z-]*)"\s*\)/g;
  let m;
  while ((m = strict.exec(clean)) !== null) {
    found.add(m.index);
    usage.push([m[1], m[2]]);
  }
  const failed = [];
  const her = /\bresp\s*\(/g;
  while ((m = her.exec(clean)) !== null) {
    if (!found.has(m.index)) failed.push(line(clean, m.index));
  }
  return { usage, failed };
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
 * @param {Iterable<string>} builtInNames Kiln'in kendi blok tipleri.
 */
export function checkCustomBlock(source, builtInNames = []) {
  const errors = [];
  const warnings = [];
  const sourceText = typeof source === "string" ? source : "";
  const clean = stripComments(sourceText);

  if (sourceText.length > CUSTOM_LIMIT.size) {
    errors.push({ code: "tooLarge", detail: String(CUSTOM_LIMIT.size) });
  }

  const name = customBlockName(sourceText);
  if (!name) {
    errors.push({ code: "nameMissing" });
  } else if (!CUSTOM_NAME_PATTERN.test(name)) {
    errors.push({ code: "nameFormat", detail: name });
  } else if (new Set(builtInNames).has(name)) {
    errors.push({ code: "nameBuiltIn", detail: name });
  }

  // İndirilen proje TypeScript strict: tipsiz parametre `next build`'i
  // düşürür (implicit any). Editör tam tip denetimi yapmıyor; en sık
  // düşülen bu hata burada yakalanıyor.
  const signature = /export\s+default\s+function\s+[A-Za-z_$][\w$]*\s*(?:<[^>]*>)?\s*\(/.exec(clean);
  if (signature) {
    let depth = 1;
    let j = signature.index + signature[0].length;
    const start = j;
    while (j < clean.length && depth > 0) {
      if (clean[j] === "(") depth += 1;
      else if (clean[j] === ")") depth -= 1;
      j += 1;
    }
    const param = clean.slice(start, j - 1).trim();
    if (param && !param.includes(":")) {
      errors.push({ code: "typeMissing", line: line(clean, signature.index) });
    }
  }

  // Kural 6: "use client" yalnızca Carousel ve mobil menüde.
  const directive = /^\s*["']use (client|server)["']/m.exec(clean);
  if (directive) {
    errors.push({ code: "useClient", detail: `use ${directive[1]}`, line: line(clean, directive.index) });
  }

  const allowed = new Set(ALLOWED_IMPORTS);
  for (const { module, position } of importsOf(clean)) {
    if (module === "react/jsx-runtime") continue;
    if (!allowed.has(module)) errors.push({ code: "importForbidden", detail: module, line: line(clean, position) });
  }

  const resp = customRespUsage(sourceText);
  for (const s of resp.failed) errors.push({ code: "respFormat", line: s });

  // Kural 2: sabit renk yok, yalnızca tema değişkenleri.
  const color = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\s*\(/.exec(clean);
  if (color) warnings.push({ code: "hardcodedColor", detail: color[0].replace(/\s*\($/, "("), line: line(clean, color.index) });

  // Kural 7: görselde alt ve loading="lazy" zorunlu. Media ikisini de kendisi basıyor.
  const imgPattern = /<img\b[^>]*>/g;
  let img;
  while ((img = imgPattern.exec(clean)) !== null) {
    if (!/\balt\s*=/.test(img[0])) {
      warnings.push({ code: "imgAlt", line: line(clean, img.index) });
    }
    if (!/\bloading\s*=/.test(img[0])) {
      warnings.push({ code: "imgLazy", line: line(clean, img.index) });
    }
  }

  // Kural 4: içerik <Reveal> ile sarılır, animation prop'u ona gider.
  if (name && !/<Reveal\b/.test(clean)) warnings.push({ code: "revealMissing" });

  return { name, errors, warnings };
}

/**
 * `fields` tanımının denetimi — derlenen modülün dışa aktardığı nesne.
 * Bilinmeyen tür, eksik seçenek gibi sorunları listeler.
 */
export function checkCustomFields(fields) {
  const errors = [];
  if (fields === undefined) return errors;
  if (!fields || typeof fields !== "object" || Array.isArray(fields)) {
    errors.push({ code: "fieldsNotObject" });
    return errors;
  }
  const walk = (fields, path) => {
    for (const [key, field] of Object.entries(fields)) {
      const name = path ? `${path}.${key}` : key;
      if (key === "id" || key === "lang") {
        errors.push({ code: "fieldNameReserved", detail: name });
        continue;
      }
      if (!field || typeof field !== "object" || !FIELD_TYPES.includes(field.type)) {
        errors.push({ code: "fieldType", detail: `${name}: ${field?.type ?? "?"}` });
        continue;
      }
      if ((field.type === "select" || field.type === "radio") && !Array.isArray(field.options)) {
        errors.push({ code: "fieldOptions", detail: name });
      }
      if (field.type === "array") {
        if (!field.arrayFields || typeof field.arrayFields !== "object") errors.push({ code: "fieldSubfields", detail: name });
        else walk(field.arrayFields, name);
      }
      if (field.type === "object") {
        if (!field.objectFields || typeof field.objectFields !== "object") errors.push({ code: "fieldSubfields", detail: name });
        else walk(field.objectFields, name);
      }
    }
  };
  walk(fields, "");
  return errors;
}

/**
 * Sitenin kendi blokları ad -> kaynak. Kaynağın adı ile kaydın adı
 * uyuşmuyorsa kaynak kazanır: dosyadaki fonksiyonun adı bloğun tipi.
 */
export function customBlocks(site) {
  const map = new Map();
  for (const b of site?.custom ?? []) {
    if (b && typeof b.source === "string") map.set(customBlockName(b.source) ?? b.name, b.source);
  }
  return map;
}

/**
 * İndirilen projenin blocks/Custom/*.tsx dosyalarından site.custom'ı
 * geri kurar (zip'ten geri yükleme). Ad dosyadaki fonksiyondan okunuyor;
 * fonksiyon adı olmayan dosya atlanır.
 *
 * @param {Array<{ path: string, text: string }>} files
 */
export function customBlocksFromFiles(files) {
  const result = [];
  for (const { path, text } of files) {
    if (!/(^|\/)blocks\/Custom\/[^/]+\.tsx$/.test(path)) continue;
    const name = customBlockName(text);
    if (name && CUSTOM_NAME_PATTERN.test(name) && !result.some((b) => b.name === name)) {
      result.push({ name: name, source: text });
    }
  }
  return result.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Kaynaktaki Tailwind sınıf adayları. Editör yalnızca bunları derliyor;
 * indirilen projede Tailwind dosyanın kendisini zaten tarıyor.
 */
export function tailwindCandidates(source) {
  return [...new Set((source ?? "").split(/[\s"'`{}()<>,;=]+/).filter((s) => s.length > 1 && s.length < 120))];
}

/** Bir kendi bloğunun sitede kaç kez kullanıldığı (bütün sayfalar). */
export function customBlockUsage(site, name) {
  return (site?.pages ?? []).reduce((t, p) => t + p.nodes.filter((n) => n.type === name).length, 0);
}

/**
 * Kendi bloğunu siteye yazar; site nesnesi değişmez, kopyası döner.
 *
 * eskiAd verilmiş ve kaynaktaki ad farklıysa blok yeniden adlandırılmış
 * demektir: o tipteki bütün düğümler yeni ada taşınır, içerik kaybolmaz.
 * Listedeki yeri korunur; yeni blok sona eklenir.
 */
export function writeCustomBlock(site, source, oldName) {
  const name = customBlockName(source);
  if (!name) throw new Error("ozelBlokuYaz: kaynakta `export default function Ad` yok");
  const list = [...(site.custom ?? [])];
  const locale = list.findIndex((b) => b.name === (oldName ?? name));
  const record = { name: name, source };
  if (locale === -1) list.push(record);
  else list[locale] = record;
  // Yeniden adlandırmada yeni ad zaten başka bir kayıttaysa o kayıt gider.
  const custom = list.filter((b, i) => b.name !== name || i === (locale === -1 ? list.length - 1 : locale));

  const isRename = oldName && oldName !== name;
  return {
    ...site,
    custom,
    pages: isRename
      ? site.pages.map((p) => ({
          ...p,
          nodes: p.nodes.map((n) => (n.type === oldName ? { ...n, type: name } : n)),
        }))
      : site.pages,
  };
}

/** Kendi bloğunu ve sitedeki bütün kullanımlarını siler. */
export function deleteCustomBlock(site, name) {
  const custom = (site.custom ?? []).filter((b) => b.name !== name);
  return {
    ...site,
    custom: custom.length ? custom : undefined,
    pages: site.pages.map((p) => ({ ...p, nodes: p.nodes.filter((n) => n.type !== name) })),
  };
}

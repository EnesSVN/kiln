import { allNodes } from "./pages-core.mjs";
import { SiteSchema, issueLine } from "./schema";
import { type Repair, repairSite } from "./site-repair";
import type { Site } from "./types";

/**
 * İndirilen projeyi editöre geri almanın saf çekirdeği.
 *
 * Studio'ya ait, çıktıya GİTMEZ. Tarayıcıya (zip açma, dosya okuma) dokunan
 * kısım lib/import-site.ts'te; burası testte doğrudan koşabilsin diye
 * yalnızca veriyle çalışıyor.
 *
 * Neden gerekiyor: export sırasında studio'da yüklenen görseller
 * public/images/ altına dosya olarak çıkıyor ve content/site.json'da yalnızca
 * "/images/gorsel-….webp" yolu kalıyor (lib/export-core.mjs ·
 * externalizeImages). O yollar studio'da yok. Zip'in tamamı yüklenirse
 * dosyalar data URI olarak geri gömülüyor; yalnızca JSON yüklenirse
 * hangi görsellerin eksik kaldığı söyleniyor.
 */

/** Export'un görselleri yazdığı yer — yalnızca bunlar geri gömülür. */
export const IMAGE_PREFIX = "/images/";

/**
 * Zip'ten geri yükleme sınırları. Sınır yoktu: zip'teki bütün
 * public/images/* dosyaları, sitede kullanılsın kullanılmasın, base64
 * olarak belleğe açılıyordu; büyük ya da sıkıştırma bombası bir zip sekmeyi
 * kilitleyebiliyordu.
 */
export const ZIP_LIMIT = Object.freeze({
  /** Zip dosyasının kendisi. */
  size: 200 * 1024 * 1024,
  /** Zip'teki dosya sayısı. */
  file: 5000,
  /** Açılan görsellerin toplamı (açılmış bayt). */
  open: 300 * 1024 * 1024,
});

/**
 * Sitenin kullandığı "/images/…" yolları: yalnızca bunlar zip'ten açılıyor.
 * Ham (henüz doğrulanmamış) veride çalışır, girdiyi değiştirmez.
 */
export function usedImages(raw: unknown): Set<string> {
  const paths = new Set<string>();
  const walk = (v: unknown, key?: string) => {
    if (typeof v === "string") {
      if (key && isImageKey(key) && v.startsWith(IMAGE_PREFIX)) paths.add(v);
    } else if (Array.isArray(v)) v.forEach((x) => walk(x));
    else if (v && typeof v === "object") Object.entries(v).forEach(([k, x]) => walk(x, k));
  };
  walk(raw);
  return paths;
}

/**
 * Görsel taşıyan alanlar: görselin ve küçük sürümlerinin `src`'si, sayfanın
 * ve sitenin `ogImage`'ı. "/images/" ile başlayan her dize görsel sayılınca
 * "/images/brosur.pdf" gibi bir bağlantı da data URI'ye dönüyordu.
 */
export function isImageKey(key: string): boolean {
  return key === "src" || key === "ogImage";
}

/** Dosya uzantısı -> mime. lib/export-core.mjs · UZANTI'nın tersi. */
const MIME: Record<string, string> = {
  webp: "image/webp",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  avif: "image/avif",
  svg: "image/svg+xml",
};

export function mimeFromExtension(path: string): string | null {
  const m = /\.([a-z0-9]+)$/i.exec(path);
  return m ? (MIME[m[1].toLowerCase()] ?? null) : null;
}

/**
 * İndirilen zip'te sitenin dosyası. Çok sayfalı sürümden beri
 * content/site.json; daha önce indirilen zip'lerde content/page.json.
 * İkisi de açılıyor.
 */
export const CONTENT_FILES = ["content/site.json", "content/page.json"] as const;

/**
 * Zip içindeki proje kökü ve içerik dosyası.
 *
 * İndirilen zip'te içerik dosyası doğrudan kökte. Ama kullanıcı zip'i
 * açıp klasörü yeniden sıkıştırdıysa her şey "kepenk/" gibi bir klasörün
 * altında duruyor. En kısa eşleşme kazanır; node_modules içindeki bir
 * kopya projeyi ele geçirmesin. Aynı kökte ikisi de varsa yenisi
 * (site.json) okunur.
 */
export function projectRoot(paths: string[]): { root: string; file: string } | null {
  const candidates = paths
    .flatMap((y) =>
      CONTENT_FILES.filter((d) => y === d || y.endsWith(`/${d}`)).map((d) => ({
        root: y.slice(0, -d.length),
        file: d as string,
        order: CONTENT_FILES.indexOf(d),
      })),
    )
    .filter((a) => !a.root.split("/").includes("node_modules"))
    .sort((a, b) => a.root.length - b.root.length || a.order - b.order);
  if (!candidates.length) return null;
  return { root: candidates[0].root, file: candidates[0].file };
}

export type RestoreResult = {
  site: Site;
  /** Bulunup geri gömülen görsel sayısı. */
  embeddedCount: number;
  /** İçerikte geçen ama dosyası verilmeyen görsel yolları. */
  missing: string[];
};

export class RestoreError extends Error {
  constructor(
    readonly key:
      | "importNoPage"
      | "importBadJson"
      | "importSchema"
      | "importUnknownBlocks"
      | "importTooLarge",
    readonly detail?: string,
  ) {
    super(detail ? `${key}: ${detail}` : key);
  }
}

/** zod hatasını okunur satıra çevirir — ilk dört sorun yeter. */
function issues(err: { issues: { path: PropertyKey[]; message: string }[] }): string {
  return err.issues
    .slice(0, 4)
    .map(issueLine)
    .join(" · ");
}

/**
 * Ham JSON -> doğrulanmış site.
 *
 * Şemadan geçmek yetmiyor: şema `type` alanını yalnızca dize olarak
 * biliyor. Bu studio'da olmayan bir blok tipi (yeniden adlandırılmış ya da
 * elle yazılmış) tuvalde sessizce boş kalır ve export'ta "bilinmeyen blok"
 * diye patlardı. Burada en baştan, adıyla söyleniyor.
 */
export function validateSite(raw: unknown, knownTypes: Iterable<string>): Site {
  const result = SiteSchema.safeParse(raw);
  if (!result.success) {
    throw new RestoreError("importSchema", issues(result.error));
  }
  checkUnknownTypes(result.data, knownTypes);
  return result.data;
}

function checkUnknownTypes(site: Site, knownTypes: Iterable<string>): void {
  // Sitenin kendi blokları da bilinen tip (lib/custom-block-core.mjs).
  const known = new Set([...knownTypes, ...(site.custom ?? []).map((b) => b.name)]);
  const unknownTypes = [...new Set(allNodes(site).map((n) => n.type))].filter(
    (t) => !known.has(t),
  );
  if (unknownTypes.length) {
    throw new RestoreError("importUnknownBlocks", unknownTypes.join(", "));
  }
}

/**
 * Dosyadan geri yüklemenin kullandığı doğrulama: şemadan geçmeyen dosya
 * önce onarılmayı deniyor (lib/site-repair.ts).
 *
 * Bozuk kayıt şeridinin indirdiği kurtarma dosyası da aynı şemaya takılıp
 * geri yüklenemiyordu; kullanıcı ne yapacağını bilmiyordu. Artık bozuk alan
 * varsayılana dönüyor ya da kaldırılıyor ve yapılan her onarım listeleniyor.
 * Onarılamayan dosya eskisi gibi şema hatasıyla reddediliyor. Bilinmeyen
 * blok tipi onarılmıyor: o blok başka bir Kiln'den geliyor olabilir.
 */
export function validateAndRepairSite(
  raw: unknown,
  knownTypes: Iterable<string>,
): { site: Site; repairs: Repair[] } {
  const types = [...knownTypes];
  try {
    return { site: validateSite(raw, types), repairs: [] };
  } catch (err) {
    if (!(err instanceof RestoreError) || err.key !== "importSchema") throw err;
    const repairedSite = repairSite(raw);
    if (!repairedSite) throw err;
    checkUnknownTypes(repairedSite.site, types);
    return repairedSite;
  }
}

/**
 * "/images/…" yollarını verilen dosyalarla data URI'ye çevirir.
 *
 * Site nesnesi DEĞİŞTİRİLMEZ, kopyası döner. `dosyalar` anahtarı sitedeki
 * yolun kendisi ("/images/gorsel-1a2b.webp"), değeri base64 içerik.
 */
export function embedImages(
  site: Site,
  files: Map<string, string>,
): RestoreResult {
  const clone: Site = JSON.parse(JSON.stringify(site));
  let embeddedCount = 0;
  const missing = new Set<string>();

  const walk = (value: unknown) => {
    if (Array.isArray(value)) return value.forEach(walk);
    if (!value || typeof value !== "object") return;
    const obj = value as Record<string, unknown>;
    for (const [key, v] of Object.entries(obj)) {
      if (typeof v === "string" && isImageKey(key) && v.startsWith(IMAGE_PREFIX)) {
        const b64 = files.get(v);
        const mime = mimeFromExtension(v);
        if (b64 !== undefined && mime) {
          obj[key] = `data:${mime};base64,${b64}`;
          embeddedCount += 1;
        } else {
          missing.add(v);
        }
      } else {
        walk(v);
      }
    }
  };

  allNodes(clone).forEach((n) => walk(n.props));
  walk(clone.meta);
  // Sayfanın kendi paylaşım görseli; sayfanın geri kalanı (düğümler) yukarıda.
  clone.pages.forEach((p) => {
    const container = { ogImage: p.ogImage };
    walk(container);
    if (container.ogImage !== undefined) p.ogImage = container.ogImage;
  });

  return { site: clone, embeddedCount, missing: [...missing].sort() };
}

/**
 * Geri yüklenen siteye kimlik verir.
 *
 * Aynı kimlikte kayıtlı bir site varsa yeni kimlik alıyor. Almasaydı eski
 * bir zip'i yüklemek, aynı sitenin o günden beri düzenlenmiş halinin
 * üstüne sessizce yazardı.
 */
export function assignIds(site: Site, savedIds: Iterable<string>, newId: () => string): Site {
  return new Set(savedIds).has(site.id) ? { ...site, id: newId() } : site;
}

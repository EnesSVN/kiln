import { tumDugumler } from "./pages-core.mjs";
import { SiteSchema, sorunSatiri } from "./schema";
import { type Onarim, siteyiOnar } from "./site-onar";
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
export const GORSEL_ONEK = "/images/";

/**
 * Zip'ten geri yükleme sınırları. Sınır yoktu: zip'teki bütün
 * public/images/* dosyaları, sitede kullanılsın kullanılmasın, base64
 * olarak belleğe açılıyordu; büyük ya da sıkıştırma bombası bir zip sekmeyi
 * kilitleyebiliyordu.
 */
export const ZIP_SINIRI = Object.freeze({
  /** Zip dosyasının kendisi. */
  boyut: 200 * 1024 * 1024,
  /** Zip'teki dosya sayısı. */
  dosya: 5000,
  /** Açılan görsellerin toplamı (açılmış bayt). */
  acik: 300 * 1024 * 1024,
});

/**
 * Sitenin kullandığı "/images/…" yolları: yalnızca bunlar zip'ten açılıyor.
 * Ham (henüz doğrulanmamış) veride çalışır, girdiyi değiştirmez.
 */
export function kullanilanGorseller(ham: unknown): Set<string> {
  const yollar = new Set<string>();
  const gez = (v: unknown, anahtar?: string) => {
    if (typeof v === "string") {
      if (anahtar && gorselAnahtariMi(anahtar) && v.startsWith(GORSEL_ONEK)) yollar.add(v);
    } else if (Array.isArray(v)) v.forEach((x) => gez(x));
    else if (v && typeof v === "object") Object.entries(v).forEach(([k, x]) => gez(x, k));
  };
  gez(ham);
  return yollar;
}

/**
 * Görsel taşıyan alanlar: görselin ve küçük sürümlerinin `src`'si, sayfanın
 * ve sitenin `ogImage`'ı. "/images/" ile başlayan her dize görsel sayılınca
 * "/images/brosur.pdf" gibi bir bağlantı da data URI'ye dönüyordu.
 */
export function gorselAnahtariMi(anahtar: string): boolean {
  return anahtar === "src" || anahtar === "ogImage";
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

export function uzantidanMime(yol: string): string | null {
  const m = /\.([a-z0-9]+)$/i.exec(yol);
  return m ? (MIME[m[1].toLowerCase()] ?? null) : null;
}

/**
 * İndirilen zip'te sitenin dosyası. Çok sayfalı sürümden beri
 * content/site.json; daha önce indirilen zip'lerde content/page.json.
 * İkisi de açılıyor.
 */
export const ICERIK_DOSYALARI = ["content/site.json", "content/page.json"] as const;

/**
 * Zip içindeki proje kökü ve içerik dosyası.
 *
 * İndirilen zip'te içerik dosyası doğrudan kökte. Ama kullanıcı zip'i
 * açıp klasörü yeniden sıkıştırdıysa her şey "kepenk/" gibi bir klasörün
 * altında duruyor. En kısa eşleşme kazanır; node_modules içindeki bir
 * kopya projeyi ele geçirmesin. Aynı kökte ikisi de varsa yenisi
 * (site.json) okunur.
 */
export function projeKoku(yollar: string[]): { kok: string; dosya: string } | null {
  const adaylar = yollar
    .flatMap((y) =>
      ICERIK_DOSYALARI.filter((d) => y === d || y.endsWith(`/${d}`)).map((d) => ({
        kok: y.slice(0, -d.length),
        dosya: d as string,
        sira: ICERIK_DOSYALARI.indexOf(d),
      })),
    )
    .filter((a) => !a.kok.split("/").includes("node_modules"))
    .sort((a, b) => a.kok.length - b.kok.length || a.sira - b.sira);
  if (!adaylar.length) return null;
  return { kok: adaylar[0].kok, dosya: adaylar[0].dosya };
}

export type GeriYuklemeSonucu = {
  site: Site;
  /** Bulunup geri gömülen görsel sayısı. */
  gomulen: number;
  /** İçerikte geçen ama dosyası verilmeyen görsel yolları. */
  eksik: string[];
};

export class GeriYuklemeHatasi extends Error {
  constructor(
    readonly anahtar:
      | "importNoPage"
      | "importBadJson"
      | "importSchema"
      | "importUnknownBlocks"
      | "importTooLarge",
    readonly ayrinti?: string,
  ) {
    super(ayrinti ? `${anahtar}: ${ayrinti}` : anahtar);
  }
}

/** zod hatasını okunur satıra çevirir — ilk dört sorun yeter. */
function sorunlar(err: { issues: { path: PropertyKey[]; message: string }[] }): string {
  return err.issues
    .slice(0, 4)
    .map(sorunSatiri)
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
export function siteyiDogrula(ham: unknown, bilinenTipler: Iterable<string>): Site {
  const sonuc = SiteSchema.safeParse(ham);
  if (!sonuc.success) {
    throw new GeriYuklemeHatasi("importSchema", sorunlar(sonuc.error));
  }
  bilinmeyenleriDenetle(sonuc.data, bilinenTipler);
  return sonuc.data;
}

function bilinmeyenleriDenetle(site: Site, bilinenTipler: Iterable<string>): void {
  // Sitenin kendi blokları da bilinen tip (lib/ozel-blok-core.mjs).
  const bilinen = new Set([...bilinenTipler, ...(site.custom ?? []).map((b) => b.name)]);
  const bilinmeyen = [...new Set(tumDugumler(site).map((n) => n.type))].filter(
    (t) => !bilinen.has(t),
  );
  if (bilinmeyen.length) {
    throw new GeriYuklemeHatasi("importUnknownBlocks", bilinmeyen.join(", "));
  }
}

/**
 * Dosyadan geri yüklemenin kullandığı doğrulama: şemadan geçmeyen dosya
 * önce onarılmayı deniyor (lib/site-onar.ts).
 *
 * Bozuk kayıt şeridinin indirdiği kurtarma dosyası da aynı şemaya takılıp
 * geri yüklenemiyordu; kullanıcı ne yapacağını bilmiyordu. Artık bozuk alan
 * varsayılana dönüyor ya da kaldırılıyor ve yapılan her onarım listeleniyor.
 * Onarılamayan dosya eskisi gibi şema hatasıyla reddediliyor. Bilinmeyen
 * blok tipi onarılmıyor: o blok başka bir Kiln'den geliyor olabilir.
 */
export function siteyiDogrulaVeOnar(
  ham: unknown,
  bilinenTipler: Iterable<string>,
): { site: Site; onarimlar: Onarim[] } {
  const tipler = [...bilinenTipler];
  try {
    return { site: siteyiDogrula(ham, tipler), onarimlar: [] };
  } catch (err) {
    if (!(err instanceof GeriYuklemeHatasi) || err.anahtar !== "importSchema") throw err;
    const onarilan = siteyiOnar(ham);
    if (!onarilan) throw err;
    bilinmeyenleriDenetle(onarilan.site, tipler);
    return onarilan;
  }
}

/**
 * "/images/…" yollarını verilen dosyalarla data URI'ye çevirir.
 *
 * Site nesnesi DEĞİŞTİRİLMEZ, kopyası döner. `dosyalar` anahtarı sitedeki
 * yolun kendisi ("/images/gorsel-1a2b.webp"), değeri base64 içerik.
 */
export function gorselleriGom(
  site: Site,
  dosyalar: Map<string, string>,
): GeriYuklemeSonucu {
  const kopya: Site = JSON.parse(JSON.stringify(site));
  let gomulen = 0;
  const eksik = new Set<string>();

  const gez = (deger: unknown) => {
    if (Array.isArray(deger)) return deger.forEach(gez);
    if (!deger || typeof deger !== "object") return;
    const nesne = deger as Record<string, unknown>;
    for (const [anahtar, v] of Object.entries(nesne)) {
      if (typeof v === "string" && gorselAnahtariMi(anahtar) && v.startsWith(GORSEL_ONEK)) {
        const b64 = dosyalar.get(v);
        const mime = uzantidanMime(v);
        if (b64 !== undefined && mime) {
          nesne[anahtar] = `data:${mime};base64,${b64}`;
          gomulen += 1;
        } else {
          eksik.add(v);
        }
      } else {
        gez(v);
      }
    }
  };

  tumDugumler(kopya).forEach((n) => gez(n.props));
  gez(kopya.meta);
  // Sayfanın kendi paylaşım görseli; sayfanın geri kalanı (düğümler) yukarıda.
  kopya.pages.forEach((p) => {
    const kap = { ogImage: p.ogImage };
    gez(kap);
    if (kap.ogImage !== undefined) p.ogImage = kap.ogImage;
  });

  return { site: kopya, gomulen, eksik: [...eksik].sort() };
}

/**
 * Geri yüklenen siteye kimlik verir.
 *
 * Aynı kimlikte kayıtlı bir site varsa yeni kimlik alıyor. Almasaydı eski
 * bir zip'i yüklemek, aynı sitenin o günden beri düzenlenmiş halinin
 * üstüne sessizce yazardı.
 */
export function kimlikVer(site: Site, kayitliKimlikler: Iterable<string>, yeniKimlik: () => string): Site {
  return new Set(kayitliKimlikler).has(site.id) ? { ...site, id: yeniKimlik() } : site;
}

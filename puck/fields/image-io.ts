/**
 * Tarayıcıda görsel küçültme ve WebP dönüşümü.
 *
 * puck/ altında duruyor çünkü studio'ya ait: ZIP'e girmez, blocks/ bunu
 * bilmez. Yeni bağımlılık yok — canvas API yetiyor.
 *
 * Sonuç data URI olarak bellekteki siteye konur; tarayıcı kaydında görselin
 * yerine IndexedDB başvurusu durur (lib/image-store.ts). Export sırasında
 * lib/export-core.mjs bunları public/images/ altına gerçek dosya yazar;
 * base64 çıktıya GİTMEZ.
 */

import { pikselKutu, type Kutu } from "./kirpma";

export const QUALITY = 0.82;

/**
 * srcset basamakları.
 *
 * Telefonda 1600px'lik bir görsel indirmenin anlamı yok: 375px'lik ekranda
 * 2x yoğunlukta bile 800 yetiyor. Üç basamak üretiliyor, tarayıcı `sizes`
 * bilgisiyle hangisini indireceğini kendi seçiyor.
 */
export const WIDTHS = [400, 800, 1600] as const;

/**
 * Hata METNİ değil ANAHTAR taşıyor: bu dosya dil bilmiyor, mesajı gösteren
 * ImageField çeviriyor. Önce burada sabit Türkçe metinler vardı ve
 * İngilizce arayüzde de öyle çıkıyorlardı.
 */
export class GorselHatasi extends Error {
  constructor(
    readonly anahtar:
      | "imgNotImage"
      | "imgDecodeFail"
      | "imgWebpFail"
      | "imgReadFail"
      | "imgNoCanvas"
      | "imgSvgTooLarge",
    readonly veri?: Record<string, string>,
  ) {
    super(anahtar);
  }
}

/** data:...;base64,XXX -> baytların sayısı (base64 çözmeden). */
export function dataUriBoyut(src: string): number {
  const i = src.indexOf("base64,");
  if (i === -1) return 0;
  const b64 = src.slice(i + 7);
  const dolgu = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
  return Math.floor((b64.length * 3) / 4) - dolgu;
}

export function insanBoyut(bayt: number): string {
  if (bayt < 1024) return `${bayt} B`;
  if (bayt < 1024 * 1024) return `${(bayt / 1024).toFixed(0)} KB`;
  return `${(bayt / 1024 / 1024).toFixed(1)} MB`;
}

export function gomuluMu(src: string | undefined): boolean {
  return !!src && src.startsWith("data:");
}

function blobDataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(new GorselHatasi("imgReadFail"));
    fr.readAsDataURL(blob);
  });
}

/** Tek bir genişlikte WebP üretir. */
async function olcekle(bitmap: ImageBitmap, hedefGenislik: number): Promise<string> {
  const olcek = Math.min(1, hedefGenislik / bitmap.width);
  const w = Math.max(1, Math.round(bitmap.width * olcek));
  const h = Math.max(1, Math.round(bitmap.height * olcek));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new GorselHatasi("imgNoCanvas");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, w, h);

  const blob = await new Promise<Blob | null>((res) =>
    canvas.toBlob(res, "image/webp", QUALITY),
  );
  if (!blob) throw new GorselHatasi("imgWebpFail");
  return blobDataUri(blob);
}

export type YuklenenGorsel = {
  src: string;
  sources?: { w: number; src: string }[];
};

/** SVG dosyası sınırı: SVG küçültülmüyor, olduğu gibi kayda giriyor. */
export const SVG_SINIRI = 2 * 1024 * 1024;

/** SVG'de betik çalıştırabilen ya da başka belge gömen öğeler. */
const SVG_YASAK_OGE = new Set(["script", "foreignobject", "iframe", "embed", "object", "audio", "video", "handler", "listener"]);

/**
 * SVG'yi temizler: betik, olay nitelikleri (onload…), dışarı giden ya da
 * javascript: bağlantıları ve @import atılıyor.
 *
 * <img> içinde SVG betiği zaten çalışmıyor; ama indirilen sitede dosya
 * public/images/ altında duruyor ve adresi doğrudan açılırsa içindeki
 * betik sitenin kökeninde çalışıyordu. Çözülemeyen SVG null döner.
 */
export function svgTemizle(metin: string): string | null {
  const belge = new DOMParser().parseFromString(metin, "image/svg+xml");
  const kok = belge.documentElement;
  if (!kok || kok.localName !== "svg" || belge.getElementsByTagName("parsererror").length) return null;
  for (const oge of [kok, ...Array.from(kok.querySelectorAll("*"))]) {
    if (SVG_YASAK_OGE.has(oge.localName.toLowerCase())) {
      oge.remove();
      continue;
    }
    for (const nitelik of Array.from(oge.attributes)) {
      const ad = nitelik.localName.toLowerCase();
      const deger = nitelik.value.trim().toLowerCase();
      const baglanti = ad === "href" || ad === "src" || ad === "action" || ad === "formaction";
      if (
        ad.startsWith("on") ||
        (baglanti && !deger.startsWith("#") && !deger.startsWith("data:image/")) ||
        /javascript:|vbscript:/.test(deger)
      ) {
        oge.removeAttributeNode(nitelik);
      }
    }
    if (oge.localName === "style" && oge.textContent) {
      oge.textContent = oge.textContent.replace(/@import[^;]*;?/gi, "");
    }
  }
  return new XMLSerializer().serializeToString(kok);
}

/** UTF-8 metni base64'e (btoa yalnızca Latin-1 alıyor). */
function utf8Base64(metin: string): string {
  const bayt = new TextEncoder().encode(metin);
  let ikili = "";
  for (let i = 0; i < bayt.length; i += 0x8000) ikili += String.fromCharCode(...bayt.subarray(i, i + 0x8000));
  return btoa(ikili);
}

/**
 * Birden çok karesi olan (hareketli) GIF mi? Her kareden önce bir "grafik
 * denetim uzantısı" (21 F9 04) geliyor; ikiden fazlası hareket demek.
 * Sıkıştırılmış veride rastlantısal eşleşme olabilir: o durumda GIF
 * olduğu gibi kalıyor, zararı yok.
 */
export function hareketliGifMi(bayt: Uint8Array): boolean {
  if (bayt.length < 6 || String.fromCharCode(...bayt.subarray(0, 3)) !== "GIF") return false;
  let kare = 0;
  for (let i = 13; i + 2 < bayt.length; i++) {
    if (bayt[i] === 0x21 && bayt[i + 1] === 0xf9 && bayt[i + 2] === 0x04 && ++kare > 1) return true;
  }
  return false;
}

/**
 * Dosyayı gömülebilir data URI'lere çevirir.
 *
 * SVG rasterleştirilmez: vektörü piksele çevirmek net kayıp olur ve zaten
 * her ölçekte keskin. Diğer biçimlerde 400/800/1600 üretilir — kaynak
 * görselden GENİŞ olan basamaklar atlanır, büyütme yapılmaz.
 */
export async function dosyadanGorsel(file: File): Promise<YuklenenGorsel> {
  if (!file.type.startsWith("image/")) {
    throw new GorselHatasi("imgNotImage", { type: file.type || file.name });
  }

  if (file.type === "image/svg+xml") {
    if (file.size > SVG_SINIRI) throw new GorselHatasi("imgSvgTooLarge", { size: insanBoyut(SVG_SINIRI) });
    const temiz = svgTemizle(await file.text());
    if (temiz === null) throw new GorselHatasi("imgDecodeFail");
    return { src: `data:image/svg+xml;base64,${utf8Base64(temiz)}` };
  }

  // Hareketli GIF WebP'ye çevrilince ilk karesinde donuyordu: olduğu gibi
  // gömülüyor (export GIF'i dosya olarak çıkarıyor).
  if (file.type === "image/gif" && hareketliGifMi(new Uint8Array(await file.arrayBuffer()))) {
    return { src: await blobDataUri(file) };
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new GorselHatasi("imgDecodeFail");
  }

  try {
    return await basamaklariUret(bitmap);
  } finally {
    bitmap.close();
  }
}

/** Bitmap'ten 400/800/1600 basamaklarını üretir (büyütme yok). */
async function basamaklariUret(bitmap: ImageBitmap): Promise<YuklenenGorsel> {
  const basamaklar = WIDTHS.filter((w) => w <= bitmap.width);
  // Kaynak en küçük basamaktan da darsa kendi genişliğinde tek sürüm.
  const hedefler = basamaklar.length ? basamaklar : [bitmap.width];

  const sources: { w: number; src: string }[] = [];
  for (const hedef of hedefler) {
    sources.push({ w: Math.min(hedef, bitmap.width), src: await olcekle(bitmap, hedef) });
  }
  // En büyüğü ana kaynak: srcset desteklemeyen yerde o kullanılır.
  const enBuyuk = sources[sources.length - 1];
  return { src: enBuyuk.src, sources: sources.length > 1 ? sources : undefined };
}

/**
 * Gömülü görseli çerçeveye göre kırpar ve basamakları yeniden üretir.
 *
 * Kaynak, görselin en büyük sürümü (src): küçük basamaktan kırpmak
 * bulanık sonuç verirdi. Kırpma geri alınabilir değil ama editörün geri al
 * düğmesi ve sürüm geçmişi eski hâli tutuyor; ayrıca bir "özgün" kopya
 * saklanmıyor, kayıt iki katına çıkmasın diye.
 */
export async function kirpilmisGorsel(src: string, kutu: Kutu): Promise<YuklenenGorsel> {
  let bitmap: ImageBitmap;
  try {
    const blob = await (await fetch(src)).blob();
    bitmap = await createImageBitmap(blob);
  } catch {
    throw new GorselHatasi("imgDecodeFail");
  }
  try {
    const { sx, sy, sw, sh } = pikselKutu(kutu, { w: bitmap.width, h: bitmap.height });
    const parca = await createImageBitmap(bitmap, sx, sy, sw, sh);
    try {
      return await basamaklariUret(parca);
    } finally {
      parca.close();
    }
  } finally {
    bitmap.close();
  }
}

/** Sürüklenen veriden ilk görsel dosyasını alır. */
export function ilkGorselDosyasi(dt: DataTransfer | null): File | null {
  if (!dt) return null;
  const dosyalar = Array.from(dt.files);
  return dosyalar.find((f) => f.type.startsWith("image/")) ?? null;
}

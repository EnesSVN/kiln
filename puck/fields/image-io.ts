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

import { pixelBox, type Box } from "./kirpma";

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
export class ImageError extends Error {
  constructor(
    readonly key:
      | "imgNotImage"
      | "imgDecodeFail"
      | "imgWebpFail"
      | "imgReadFail"
      | "imgNoCanvas"
      | "imgSvgTooLarge",
    readonly data?: Record<string, string>,
  ) {
    super(key);
  }
}

/** data:...;base64,XXX -> baytların sayısı (base64 çözmeden). */
export function dataUriSize(src: string): number {
  const i = src.indexOf("base64,");
  if (i === -1) return 0;
  const b64 = src.slice(i + 7);
  const padding = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
  return Math.floor((b64.length * 3) / 4) - padding;
}

export function humanSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function isEmbedded(src: string | undefined): boolean {
  return !!src && src.startsWith("data:");
}

function blobDataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(new ImageError("imgReadFail"));
    fr.readAsDataURL(blob);
  });
}

/** Tek bir genişlikte WebP üretir. */
async function scaleBitmap(bitmap: ImageBitmap, targetWidth: number): Promise<string> {
  const scale = Math.min(1, targetWidth / bitmap.width);
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new ImageError("imgNoCanvas");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, w, h);

  const blob = await new Promise<Blob | null>((res) =>
    canvas.toBlob(res, "image/webp", QUALITY),
  );
  if (!blob) throw new ImageError("imgWebpFail");
  return blobDataUri(blob);
}

export type UploadedImage = {
  src: string;
  sources?: { w: number; src: string }[];
};

/** SVG dosyası sınırı: SVG küçültülmüyor, olduğu gibi kayda giriyor. */
export const SVG_LIMIT = 2 * 1024 * 1024;

/** SVG'de betik çalıştırabilen ya da başka belge gömen öğeler. */
const SVG_FORBIDDEN_ELEMENTS = new Set(["script", "foreignobject", "iframe", "embed", "object", "audio", "video", "handler", "listener"]);

/**
 * SVG'yi temizler: betik, olay nitelikleri (onload…), dışarı giden ya da
 * javascript: bağlantıları ve @import atılıyor.
 *
 * <img> içinde SVG betiği zaten çalışmıyor; ama indirilen sitede dosya
 * public/images/ altında duruyor ve adresi doğrudan açılırsa içindeki
 * betik sitenin kökeninde çalışıyordu. Çözülemeyen SVG null döner.
 */
export function sanitizeSvg(text: string): string | null {
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const root = doc.documentElement;
  if (!root || root.localName !== "svg" || doc.getElementsByTagName("parsererror").length) return null;
  for (const item of [root, ...Array.from(root.querySelectorAll("*"))]) {
    if (SVG_FORBIDDEN_ELEMENTS.has(item.localName.toLowerCase())) {
      item.remove();
      continue;
    }
    for (const attribute of Array.from(item.attributes)) {
      const name = attribute.localName.toLowerCase();
      const value = attribute.value.trim().toLowerCase();
      const link = name === "href" || name === "src" || name === "action" || name === "formaction";
      if (
        name.startsWith("on") ||
        (link && !value.startsWith("#") && !value.startsWith("data:image/")) ||
        /javascript:|vbscript:/.test(value)
      ) {
        item.removeAttributeNode(attribute);
      }
    }
    if (item.localName === "style" && item.textContent) {
      item.textContent = item.textContent.replace(/@import[^;]*;?/gi, "");
    }
  }
  return new XMLSerializer().serializeToString(root);
}

/** UTF-8 metni base64'e (btoa yalnızca Latin-1 alıyor). */
function utf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/**
 * Birden çok karesi olan (hareketli) GIF mi? Her kareden önce bir "grafik
 * denetim uzantısı" (21 F9 04) geliyor; ikiden fazlası hareket demek.
 * Sıkıştırılmış veride rastlantısal eşleşme olabilir: o durumda GIF
 * olduğu gibi kalıyor, zararı yok.
 */
export function isAnimatedGif(bytes: Uint8Array): boolean {
  if (bytes.length < 6 || String.fromCharCode(...bytes.subarray(0, 3)) !== "GIF") return false;
  let frameCount = 0;
  for (let i = 13; i + 2 < bytes.length; i++) {
    if (bytes[i] === 0x21 && bytes[i + 1] === 0xf9 && bytes[i + 2] === 0x04 && ++frameCount > 1) return true;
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
export async function imageFromFile(file: File): Promise<UploadedImage> {
  if (!file.type.startsWith("image/")) {
    throw new ImageError("imgNotImage", { type: file.type || file.name });
  }

  if (file.type === "image/svg+xml") {
    if (file.size > SVG_LIMIT) throw new ImageError("imgSvgTooLarge", { size: humanSize(SVG_LIMIT) });
    const clean = sanitizeSvg(await file.text());
    if (clean === null) throw new ImageError("imgDecodeFail");
    return { src: `data:image/svg+xml;base64,${utf8Base64(clean)}` };
  }

  // Hareketli GIF WebP'ye çevrilince ilk karesinde donuyordu: olduğu gibi
  // gömülüyor (export GIF'i dosya olarak çıkarıyor).
  if (file.type === "image/gif" && isAnimatedGif(new Uint8Array(await file.arrayBuffer()))) {
    return { src: await blobDataUri(file) };
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ImageError("imgDecodeFail");
  }

  try {
    return await buildWidthSteps(bitmap);
  } finally {
    bitmap.close();
  }
}

/** Bitmap'ten 400/800/1600 basamaklarını üretir (büyütme yok). */
async function buildWidthSteps(bitmap: ImageBitmap): Promise<UploadedImage> {
  const widthSteps = WIDTHS.filter((w) => w <= bitmap.width);
  // Kaynak en küçük basamaktan da darsa kendi genişliğinde tek sürüm.
  const targetWidths = widthSteps.length ? widthSteps : [bitmap.width];

  const sources: { w: number; src: string }[] = [];
  for (const target of targetWidths) {
    sources.push({ w: Math.min(target, bitmap.width), src: await scaleBitmap(bitmap, target) });
  }
  // En büyüğü ana kaynak: srcset desteklemeyen yerde o kullanılır.
  const largest = sources[sources.length - 1];
  return { src: largest.src, sources: sources.length > 1 ? sources : undefined };
}

/**
 * Gömülü görseli çerçeveye göre kırpar ve basamakları yeniden üretir.
 *
 * Kaynak, görselin en büyük sürümü (src): küçük basamaktan kırpmak
 * bulanık sonuç verirdi. Kırpma geri alınabilir değil ama editörün geri al
 * düğmesi ve sürüm geçmişi eski hâli tutuyor; ayrıca bir "özgün" kopya
 * saklanmıyor, kayıt iki katına çıkmasın diye.
 */
export async function croppedImage(src: string, box: Box): Promise<UploadedImage> {
  let bitmap: ImageBitmap;
  try {
    const blob = await (await fetch(src)).blob();
    bitmap = await createImageBitmap(blob);
  } catch {
    throw new ImageError("imgDecodeFail");
  }
  try {
    const { sx, sy, sw, sh } = pixelBox(box, { w: bitmap.width, h: bitmap.height });
    const segments = await createImageBitmap(bitmap, sx, sy, sw, sh);
    try {
      return await buildWidthSteps(segments);
    } finally {
      segments.close();
    }
  } finally {
    bitmap.close();
  }
}

/** Sürüklenen veriden ilk görsel dosyasını alır. */
export function firstImageFile(dt: DataTransfer | null): File | null {
  if (!dt) return null;
  const files = Array.from(dt.files);
  return files.find((f) => f.type.startsWith("image/")) ?? null;
}

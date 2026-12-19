/**
 * Shrinking images and converting to WebP in the browser.
 *
 * It sits under puck/ because it belongs to the studio: it does not go into
 * the ZIP and blocks/ knows nothing about it. No new dependency — the
 * canvas API is enough.
 *
 * The result is put into the in-memory site as a data URI; in the browser
 * record an IndexedDB reference stands in for the image
 * (lib/image-store.ts). During export, lib/export-core.mjs writes them as
 * real files under public/images/; base64 does NOT go into the output.
 */

import { pixelBox, type Box } from "./crop";

export const QUALITY = 0.82;

/**
 * srcset steps.
 *
 * There is no point downloading a 1600px image on a phone: on a 375px
 * screen even 2x density needs only 800. Three steps are produced, and the
 * browser picks which one to download using `sizes`.
 */
export const WIDTHS = [400, 800, 1600] as const;

/**
 * Carries a KEY, not error TEXT: this file knows no language, ImageField,
 * which shows the message, translates it. There used to be hard-coded
 * Turkish texts here, and they showed up like that in the English
 * interface too.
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

/** data:...;base64,XXX -> the number of bytes (without decoding base64). */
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

/** Produces a WebP at a single width. */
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

/** The SVG file limit: SVGs are not shrunk, they go into the record as they are. */
export const SVG_LIMIT = 2 * 1024 * 1024;

/** Elements in SVG that can run scripts or embed other documents. */
const SVG_FORBIDDEN_ELEMENTS = new Set(["script", "foreignobject", "iframe", "embed", "object", "audio", "video", "handler", "listener"]);

/**
 * Cleans an SVG: scripts, event attributes (onload…), outgoing or
 * javascript: links and @import are dropped.
 *
 * SVG scripts don't run inside <img> anyway; but on the downloaded site
 * the file sits under public/images/, and if its address was opened
 * directly, the script inside ran on the site's origin. An SVG that cannot
 * be parsed returns null.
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

/** UTF-8 text to base64 (btoa takes only Latin-1). */
function utf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/**
 * Is it a GIF with several frames (animated)? Each frame is preceded by a
 * "graphic control extension" (21 F9 04); more than two means motion.
 * There may be a chance match in the compressed data: in that case the GIF
 * stays as it is, no harm done.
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
 * Turns a file into embeddable data URIs.
 *
 * SVGs are not rasterised: turning a vector into pixels is a pure loss,
 * and it is sharp at every scale anyway. For other formats 400/800/1600
 * are produced — steps WIDER than the source image are skipped; no
 * upscaling.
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

  // An animated GIF froze on its first frame when converted to WebP: it is
  // embedded as it is (the export extracts the GIF as a file).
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

/** Produces the 400/800/1600 steps from a bitmap (no upscaling). */
async function buildWidthSteps(bitmap: ImageBitmap): Promise<UploadedImage> {
  const widthSteps = WIDTHS.filter((w) => w <= bitmap.width);
  // If the source is narrower than the smallest step, a single version at its own width.
  const targetWidths = widthSteps.length ? widthSteps : [bitmap.width];

  const sources: { w: number; src: string }[] = [];
  for (const target of targetWidths) {
    sources.push({ w: Math.min(target, bitmap.width), src: await scaleBitmap(bitmap, target) });
  }
  // The largest is the main source: used where srcset is not supported.
  const largest = sources[sources.length - 1];
  return { src: largest.src, sources: sources.length > 1 ? sources : undefined };
}

/**
 * Crops the embedded image to the frame and produces the steps again.
 *
 * The source is the image's largest version (src): cropping from a small
 * step would give a blurry result. Cropping cannot be undone by itself,
 * but the editor's undo button and the version history keep the old
 * state; a separate "original" copy is not kept, so the record does not
 * double in size.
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

/** Takes the first image file from the dragged data. */
export function firstImageFile(dt: DataTransfer | null): File | null {
  if (!dt) return null;
  const files = Array.from(dt.files);
  return files.find((f) => f.type.startsWith("image/")) ?? null;
}

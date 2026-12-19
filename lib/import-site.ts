import JSZip from "jszip";
import { blocks } from "@/blocks";
import {
  IMAGE_PREFIX,
  RestoreError,
  ZIP_LIMIT,
  usedImages,
  type RestoreResult,
  embedImages,
  assignIds,
  projectRoot,
  validateAndRepairSite,
} from "./import-core";
import type { Repair } from "./site-repair";
import { customBlocksFromFiles } from "./custom-block-core.mjs";
import { listSites } from "./storage";
import { newId } from "./id";

/**
 * Dosyadan siteyi editöre geri alır: studio'nun "JSON indir" dosyası,
 * indirilen projenin content/site.json'ı (eski zip'lerde content/page.json)
 * ya da projenin zip'inin tamamı. Tek sayfalık eski dosyalar şemada çok
 * sayfalı biçime çevriliyor (lib/pages-core.mjs · sayfalaraTasi).
 *
 * Studio'ya ait, çıktıya GİTMEZ. Asıl iş lib/import-core.ts'te.
 */

/** Zip dosyaları "PK\x03\x04" ile başlar; uzantıya güvenmiyoruz. */
async function isZip(file: File): Promise<boolean> {
  const start = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  return start[0] === 0x50 && start[1] === 0x4b && start[2] === 0x03 && start[3] === 0x04;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new RestoreError("importBadJson", err instanceof Error ? err.message : String(err));
  }
}

/** JSZip'in açılmış boyutu (iç alan; yoksa bilinmiyor). */
function uncompressedSize(file: JSZip.JSZipObject): number | undefined {
  const size = (file as unknown as { _data?: { uncompressedSize?: unknown } })._data?.uncompressedSize;
  return typeof size === "number" ? size : undefined;
}

async function fromZip(file: File): Promise<{ raw: unknown; images: Map<string, string> }> {
  if (file.size > ZIP_LIMIT.size) throw new RestoreError("importTooLarge");
  const zip = await JSZip.loadAsync(file);
  const paths = Object.keys(zip.files).filter((y) => !zip.files[y].dir);
  if (paths.length > ZIP_LIMIT.file) throw new RestoreError("importTooLarge");
  const found = projectRoot(paths);
  if (found === null) throw new RestoreError("importNoPage");
  const { root, file: pageFile } = found;

  const raw = parseJson(await zip.file(`${root}${pageFile}`)!.async("string"));

  // Yalnızca public/images/ — export'un studio'dan taşıdığı görseller.
  // public/demo gibi diğer yollar studio'nun kendi public/ klasöründe de var.
  // Yalnızca sitede geçen görseller açılıyor; toplam açılmış boyut sınırlı.
  const required = usedImages(raw);
  const images = new Map<string, string>();
  const prefix = `${root}public${IMAGE_PREFIX}`;
  let total = 0;
  for (const path of paths) {
    if (!path.startsWith(prefix)) continue;
    const locale = path.slice(`${root}public`.length);
    if (!required.has(locale)) continue;
    const file = zip.file(path)!;
    total += uncompressedSize(file) ?? 0;
    if (total > ZIP_LIMIT.open) throw new RestoreError("importTooLarge");
    images.set(locale, await file.async("base64"));
  }
  /*
    Kendi blokları indirilen projede site.json'da DEĞİL, kendi dosyalarında
    (blocks/Custom/<Ad>.tsx): proje sahibi onları orada düzenliyor olabilir.
    Geri yüklemede dosyalar okunuyor, dosyadaki hali kazanıyor.
  */
  const customFiles = [];
  for (const path of paths) {
    if (!path.startsWith(`${root}blocks/Custom/`) || !path.endsWith(".tsx")) continue;
    customFiles.push({ path: path.slice(root.length), text: await zip.file(path)!.async("string") });
  }
  const custom = customBlocksFromFiles(customFiles);
  if (custom.length && raw && typeof raw === "object") {
    (raw as { custom?: unknown }).custom = custom;
  }
  return { raw, images };
}

export type SiteFromFile = RestoreResult & {
  /** Dosya bir zip miydi (görseller geri gömülebildi mi)? */
  zip: boolean;
  /** Aynı kimlikte kayıt vardı, site kopya olarak açıldı. */
  clone: boolean;
  /** Şemadan geçmeyen dosyada yapılan onarımlar; sağlam dosyada boş. */
  repairs: Repair[];
};

export async function siteFromFile(file: File): Promise<SiteFromFile> {
  const zip = await isZip(file);
  const { raw, images } = zip
    ? await fromZip(file)
    : { raw: parseJson(await file.text()), images: new Map<string, string>() };

  const { site: validated, repairs } = validateAndRepairSite(raw, Object.keys(blocks));
  const result = embedImages(validated, images);
  const site = assignIds(
    result.site,
    listSites().map((s) => s.id),
    newId,
  );
  return { ...result, site, zip, clone: site.id !== result.site.id, repairs };
}

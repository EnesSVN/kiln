/**
 * Şemadan geçmeyen site kaydını onarmayı dener.
 *
 * Bozuk kayıt (elle düzenlenmiş JSON, eski sürümden kalan alan) kullanıcıya
 * yalnızca "JSON olarak indir" seçeneği bırakıyordu; indirilen dosya da aynı
 * şemaya takılıp geri yüklenemiyordu. Teknik olmayan kullanıcı için site
 * kaybolmuş oluyordu. Burada şemanın her sorunu tek tek, en az veri kaybıyla
 * gideriliyor ve yapılan her değişiklik listeleniyor:
 *
 * 1. Bozuk değerin aynı yerde bir varsayılanı varsa (tema rengi, font, başlık)
 *    varsayılana dönüyor.
 * 2. Sayfa adresi geçersizse ya da tekrar ediyorsa sayfaya yeni bir adres
 *    veriliyor; sayfa ve içeriği kalıyor.
 * 3. Alan isteğe bağlıysa siliniyor.
 * 4. Hâlâ geçmiyorsa sorunu taşıyan en içteki liste öğesi (blok, bağlantı,
 *    kendi bloğun) kaldırılıyor. Ana sayfa hiçbir zaman kaldırılmıyor.
 *
 * Onarılamayan kayıtta null dönüyor; çağıran "indir" seçeneğine düşüyor.
 *
 * STUDIO'YA AİT. Çıktı repo'suna gitmez.
 */
import { newId } from "./kimlik";
import { HOME_PAGE, migrateToPages } from "./pages-core.mjs";
import { PRESETS } from "./presets";
import { SiteSchema, pathLine } from "./schema";
import type { Site } from "./types";

export type RepairAction = "fallback" | "path" | "deleted" | "removed";
export type Repair = { path: string; transaction: RepairAction };

type Path = PropertyKey[];

const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/** Bozuk değerin yerine konabilecek varsayılanlar — yeni boş sitenin değerleri. */
const ROOT_DEFAULTS: Record<string, unknown> = {
  version: 2,
  meta: { title: "Site", description: "", lang: "tr" },
  tokens: PRESETS[0].tokens,
};

/** Yoldaki değerin varsayılanı; yoksa undefined. */
function findDefault(path: Path): unknown {
  const [a, n, b, , c] = path;
  if (path.length === 1 && a === "id") return newId();
  if (a === "pages" && typeof n === "number") {
    if (path.length === 3 && b === "title") return `Sayfa ${n + 1}`;
    if (path.length === 3 && b === "nodes") return [];
    if (path.length === 5 && b === "nodes" && c === "id") return newId();
    if (path.length === 5 && b === "nodes" && c === "props") return {};
    return undefined;
  }
  return read(ROOT_DEFAULTS, path);
}

function read(root: unknown, path: Path): unknown {
  let v = root;
  for (const k of path) {
    if (v === null || typeof v !== "object") return undefined;
    v = (v as Record<PropertyKey, unknown>)[k];
  }
  return v;
}

function write(root: unknown, path: Path, value: unknown): boolean {
  const parent = read(root, path.slice(0, -1));
  if (parent === null || typeof parent !== "object") return false;
  (parent as Record<PropertyKey, unknown>)[path[path.length - 1]] = value;
  return true;
}

const samePath = (a: Path, b: Path) => a.length === b.length && a.every((k, i) => k === b[i]);

/** Anahtarı siler; anahtar zorunluysa (silince aynı yerde sorun kalıyorsa) dokunmaz. */
function remove(root: unknown, path: Path): boolean {
  const parent = read(root, path.slice(0, -1));
  if (!isObject(parent)) return false;
  const key = path[path.length - 1] as string;
  if (!(key in parent)) return false;
  const old = parent[key];
  delete parent[key];
  const parsed = SiteSchema.safeParse(root);
  if (!parsed.success && parsed.error.issues.some((s) => samePath(s.path as Path, path))) {
    parent[key] = old;
    return false;
  }
  return true;
}

/**
 * Ana sayfa yoksa ilk sayfa ana sayfa olur; birden çoksa fazlası yeni adres
 * alır. Hiç sayfa yoksa boş bir ana sayfa eklenir.
 */
function fixHomePage(root: unknown): boolean {
  const pages = read(root, ["pages"]);
  if (!Array.isArray(pages)) return false;
  if (pages.length === 0) {
    pages.push({ slug: HOME_PAGE, title: "Ana sayfa", nodes: [] });
    return true;
  }
  const homePages = pages
    .map((p, i) => (isObject(p) && p.slug === HOME_PAGE ? i : -1))
    .filter((i) => i >= 0);
  if (homePages.length === 0) {
    if (!isObject(pages[0])) return false;
    pages[0].slug = HOME_PAGE;
    return true;
  }
  if (homePages.length === 1) return false;
  for (const i of homePages.slice(1)) isNewPath(root, ["pages", i, "slug"]);
  return true;
}

/** Yoldaki en içteki liste öğesini kaldırır. Ana sayfa korunur. */
function removeItem(root: unknown, path: Path): Path | null {
  for (let i = path.length - 1; i >= 0; i--) {
    if (typeof path[i] !== "number") continue;
    const list = read(root, path.slice(0, i));
    if (!Array.isArray(list)) continue;
    const item = list[path[i] as number];
    if (path[i - 1] === "pages" && i === 1 && isObject(item) && item.slug === HOME_PAGE) return null;
    list.splice(path[i] as number, 1);
    return path.slice(0, i + 1);
  }
  return null;
}

/** pages[i].slug sorunu: kullanılmayan "sayfa-N" adresi. */
function isNewPath(root: unknown, path: Path): boolean {
  if (path.length !== 3 || path[0] !== "pages" || path[2] !== "slug") return false;
  const pages = read(root, ["pages"]);
  if (!Array.isArray(pages)) return false;
  const getUsed = new Set(pages.map((p) => (isObject(p) ? p.slug : undefined)));
  let n = (path[1] as number) + 1;
  while (getUsed.has(`sayfa-${n}`)) n++;
  return write(root, path, `sayfa-${n}`);
}

const pathText = (path: Path) => pathLine(path);

export function repairSite(raw: unknown): { site: Site; repairs: Repair[] } | null {
  if (!isObject(raw)) return null;
  // Şemanın ön işlemi (1. sürüm -> sayfalar) burada da yapılıyor ki sorun
  // yolları bu kopyadaki yerleri göstersin.
  const clone: unknown = migrateToPages(JSON.parse(JSON.stringify(raw)));
  const repairs: Repair[] = [];
  // Aynı yolda aynı işlem ikinci kez denenmez: döngüye girmesin.
  const tried = new Set<string>();

  for (let kind = 0; kind < 200; kind++) {
    const result = SiteSchema.safeParse(clone);
    if (result.success) return { site: result.data as Site, repairs };

    const issue = result.error.issues[0];
    const path = issue.path as Path;
    const key = pathText(path);
    const attempt = (transaction: RepairAction, fn: () => boolean) => {
      if (tried.has(`${transaction}:${key}`)) return false;
      tried.add(`${transaction}:${key}`);
      if (!fn()) return false;
      repairs.push({ path: key, transaction });
      return true;
    };

    if (path.length === 1 && path[0] === "pages" && attempt("path", () => fixHomePage(clone))) continue;
    const fallback = findDefault(path);
    if (
      fallback !== undefined &&
      attempt("fallback", () => write(clone, path, JSON.parse(JSON.stringify(fallback))))
    )
      continue;
    if (attempt("path", () => isNewPath(clone, path))) continue;
    if (attempt("deleted", () => remove(clone, path))) continue;
    const removed = removeItem(clone, path);
    if (removed) {
      repairs.push({ path: pathText(removed), transaction: "removed" });
      continue;
    }
    return null;
  }
  return null;
}

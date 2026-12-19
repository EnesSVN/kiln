/**
 * İndirilen projeye hangi lib dosyalarının gideceğini kaynaktan çıkarır.
 *
 * Eskiden liste iki yerde elle tutuluyordu (scripts/bundle.mjs ve
 * lib/export-core.mjs). Yeni bir paylaşılan dosya birine yazılıp ötekine
 * yazılmayınca zip sorunsuz üretiliyor ama açılan repo derlenmiyordu.
 * Artık tek kaynak import'ların kendisi: blokların ve şablonların
 * `@/lib/...` import'ları, oradan da lib içindeki `./...` import'ları
 * izlenir. Hiçbir bloğun ya da şablonun import etmediği lib dosyası gitmez.
 *
 * Liste site başına değil, bütün bloklar için bir kez çıkarılıyor: blok
 * dosyaları yalnızca sitede kullanılınca zip'e giriyor ama lib listesi her
 * zip'te aynı. Sitede olmayan bir bloğun kullandığı lib dosyası da gidiyor
 * (ör. yazısı olmayan sitede lib/rich-text.ts). Zararsız: derleniyor, hiçbir
 * sayfa onu yüklemediği için tarayıcıya da gitmiyor.
 *
 * STUDIO'YA AİT, Node'da koşar. Kullananlar: scripts/bundle.mjs (sonucu
 * generated/files.mjs'e SHIPPED_LIB olarak yazar), scripts/i18n-check.mjs.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const EXTENSIONS = ["", ".ts", ".tsx", ".mjs", ".js"];

/** Çıktının package.json'ında her zaman olan paketler. */
const ALWAYS = ["react", "react-dom", "next"];

const posix = (p) => p.split(sep).join("/");

function walk(directory, acc = []) {
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) walk(path, acc);
    else acc.push(path);
  }
  return acc;
}

/** Yorumları at — yorumdaki örnek import'lar sayılmasın. */
function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

/**
 * `from "x"` ve yan etkili `import "x"` belirteçleri. Tek tırnak da
 * sayılıyor: `from './x'` yazan bir dosyanın bağımlılığı çıktıya eksik
 * gitmesin.
 */
export function specifiers(src) {
  const re = /(?:from\s+|import\s+)(["'])([^"']+)\1/g;
  const out = [];
  let m;
  while ((m = re.exec(stripComments(src))) !== null) out.push(m[2]);
  return out;
}

/** "lib/anim" → "lib/anim.ts" (diskte hangisi varsa). */
function resolvePath(root, bare) {
  for (const u of EXTENSIONS) {
    const candidate = bare + u;
    const full = join(root, candidate);
    if (existsSync(full) && statSync(full).isFile()) return posix(candidate);
  }
  return null;
}

/** Astro şablonlarının klasörü. Next şablonları template/'in geri kalanı. */
export const ASTRO_TEMPLATE = "template/astro";

/**
 * Çıktıya giden lib dosyaları, sıralı.
 *
 * Bir lib dosyası çıktıda olmayan bir pakete (zod gibi) ya da studio'ya
 * ait bir yola (@/generated, @/puck) dayanıyorsa PATLAR: o dosya çıktıda
 * derlenmez ve bunu ancak zip'i açan kişi fark ederdi.
 *
 * İki çıktı türünün listesi ayrı: Next şablonları lib/render.tsx'i
 * kullanıyor, Astro şablonları blokları kendisi diziyor. Bir türün
 * kullanmadığı dosya o türün zip'ine girmesin.
 *
 * @param {string} [root] repo kökü (testler için)
 * @param {"next" | "astro"} [target] çıktı türü
 * @returns {string[]}
 */
export function shippedLib(root = ROOT, target = "next") {
  const templates = walk(join(root, "template"))
    .map((f) => posix(relative(root, f)))
    .filter((f) => f.startsWith(`${ASTRO_TEMPLATE}/`) === (target === "astro"));
  const seeds = [...walk(join(root, "blocks")).map((f) => posix(relative(root, f))), ...templates];

  const found = new Set();
  const queue = [];
  const add = (path, from) => {
    const file = resolvePath(root, path);
    if (!file) {
      throw new Error(`[shipped] ${from} "${path}" dosyasını import ediyor ama dosya yok`);
    }
    if (!found.has(file)) {
      found.add(file);
      queue.push(file);
    }
  };

  for (const f of seeds) {
    for (const b of specifiers(readFileSync(join(root, f), "utf8"))) {
      if (b.startsWith("@/lib/")) add(b.slice(2), f);
    }
  }

  while (queue.length) {
    const f = queue.shift();
    for (const b of specifiers(readFileSync(join(root, f), "utf8"))) {
      if (b.startsWith("./") || b.startsWith("../")) {
        const target = posix(join(dirname(f), b));
        if (!target.startsWith("lib/")) {
          throw new Error(`[shipped] ${f} lib dışına göreli import ediyor: ${b}`);
        }
        add(target, f);
      } else if (b.startsWith("@/lib/")) {
        add(b.slice(2), f);
      } else if (b === "@/blocks" || b.startsWith("@/blocks/") || b === "@/content/site.json") {
        // Bloklar ve içerik çıktıda zaten var.
      } else if (b.startsWith("@/")) {
        throw new Error(`[shipped] ${f} studio'ya ait bir yolu import ediyor: ${b} — çıktıda derlenmez`);
      } else if (!b.startsWith("node:")) {
        const pkg = b.startsWith("@") ? b.split("/").slice(0, 2).join("/") : b.split("/")[0];
        // Astro çıktısında next paketi yok: lib dosyası next'e dayanırsa orada derlenmez.
        if (!ALWAYS.includes(pkg) || (target === "astro" && pkg === "next")) {
          throw new Error(
            `[shipped] ${f} "${pkg}" paketini import ediyor ama paket çıktıya gitmiyor. ` +
              "Paylaşılan lib dosyaları yalnızca react/next kullanabilir.",
          );
        }
      }
    }
  }

  return [...found].sort();
}

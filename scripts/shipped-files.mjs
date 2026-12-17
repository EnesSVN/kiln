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
const UZANTILAR = ["", ".ts", ".tsx", ".mjs", ".js"];

/** Çıktının package.json'ında her zaman olan paketler. */
const HER_ZAMAN = ["react", "react-dom", "next"];

const posix = (p) => p.split(sep).join("/");

function gez(dizin, acc = []) {
  for (const ad of readdirSync(dizin)) {
    const yol = join(dizin, ad);
    if (statSync(yol).isDirectory()) gez(yol, acc);
    else acc.push(yol);
  }
  return acc;
}

/** Yorumları at — yorumdaki örnek import'lar sayılmasın. */
function yorumsuz(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

/**
 * `from "x"` ve yan etkili `import "x"` belirteçleri. Tek tırnak da
 * sayılıyor: `from './x'` yazan bir dosyanın bağımlılığı çıktıya eksik
 * gitmesin.
 */
export function belirtecler(src) {
  const re = /(?:from\s+|import\s+)(["'])([^"']+)\1/g;
  const out = [];
  let m;
  while ((m = re.exec(yorumsuz(src))) !== null) out.push(m[2]);
  return out;
}

/** "lib/anim" → "lib/anim.ts" (diskte hangisi varsa). */
function coz(kok, yolsuz) {
  for (const u of UZANTILAR) {
    const aday = yolsuz + u;
    const tam = join(kok, aday);
    if (existsSync(tam) && statSync(tam).isFile()) return posix(aday);
  }
  return null;
}

/** Astro şablonlarının klasörü. Next şablonları template/'in geri kalanı. */
export const ASTRO_SABLON = "template/astro";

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
 * @param {string} [kok] repo kökü (testler için)
 * @param {"next" | "astro"} [hedef] çıktı türü
 * @returns {string[]}
 */
export function shippedLib(kok = ROOT, hedef = "next") {
  const sablonlar = gez(join(kok, "template"))
    .map((f) => posix(relative(kok, f)))
    .filter((f) => f.startsWith(`${ASTRO_SABLON}/`) === (hedef === "astro"));
  const tohumlar = [...gez(join(kok, "blocks")).map((f) => posix(relative(kok, f))), ...sablonlar];

  const bulunan = new Set();
  const kuyruk = [];
  const ekle = (yol, kimden) => {
    const dosya = coz(kok, yol);
    if (!dosya) {
      throw new Error(`[shipped] ${kimden} "${yol}" dosyasını import ediyor ama dosya yok`);
    }
    if (!bulunan.has(dosya)) {
      bulunan.add(dosya);
      kuyruk.push(dosya);
    }
  };

  for (const f of tohumlar) {
    for (const b of belirtecler(readFileSync(join(kok, f), "utf8"))) {
      if (b.startsWith("@/lib/")) ekle(b.slice(2), f);
    }
  }

  while (kuyruk.length) {
    const f = kuyruk.shift();
    for (const b of belirtecler(readFileSync(join(kok, f), "utf8"))) {
      if (b.startsWith("./") || b.startsWith("../")) {
        const hedef = posix(join(dirname(f), b));
        if (!hedef.startsWith("lib/")) {
          throw new Error(`[shipped] ${f} lib dışına göreli import ediyor: ${b}`);
        }
        ekle(hedef, f);
      } else if (b.startsWith("@/lib/")) {
        ekle(b.slice(2), f);
      } else if (b === "@/blocks" || b.startsWith("@/blocks/") || b === "@/content/site.json") {
        // Bloklar ve içerik çıktıda zaten var.
      } else if (b.startsWith("@/")) {
        throw new Error(`[shipped] ${f} studio'ya ait bir yolu import ediyor: ${b} — çıktıda derlenmez`);
      } else if (!b.startsWith("node:")) {
        const paket = b.startsWith("@") ? b.split("/").slice(0, 2).join("/") : b.split("/")[0];
        // Astro çıktısında next paketi yok: lib dosyası next'e dayanırsa orada derlenmez.
        if (!HER_ZAMAN.includes(paket) || (hedef === "astro" && paket === "next")) {
          throw new Error(
            `[shipped] ${f} "${paket}" paketini import ediyor ama paket çıktıya gitmiyor. ` +
              "Paylaşılan lib dosyaları yalnızca react/next kullanabilir.",
          );
        }
      }
    }
  }

  return [...bulunan].sort();
}

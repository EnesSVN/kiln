/**
 * build-example.mjs çıktı klasörünü silmeden önce sorulan soru.
 *
 * Betik her çalıştırmada çıktı klasörünü silip baştan üretiyor. Eskiden
 * `--out` ne verilirse siliniyordu: `--out .` deponun tamamını, `--out ..`
 * onun üst klasörünü götürüyordu. Artık:
 *   - diskin kökü, depo kökü ve depoyu içeren klasörler hiç silinmiyor;
 *   - boş ya da hiç olmayan klasör sorunsuz;
 *   - dolu klasör ancak bu betiğin önceki çıktısıysa (ISARET dosyası var)
 *     ya da depodaki dist/ altındaysa siliniyor.
 *
 * Yalnızca karar veriyor, hiçbir şey silmiyor; test bunu dosya sistemine
 * dokunmadan sınayabilsin diye ayrı dosyada.
 *
 * STUDIO'YA AİT, Node'da koşar.
 */
import { existsSync, readdirSync } from "node:fs";
import { isAbsolute, join, parse, relative, resolve } from "node:path";

/** Betiğin önceki çıktısını gösteren işaret dosyası. */
export const MARKUP_CHARS = ".kiln-example";

/** `icinde`, `kok`un kendisi ya da altında mı? */
function isWithin(target, root) {
  const r = relative(root, target);
  return r === "" || (!r.startsWith("..") && !isAbsolute(r));
}

/**
 * Silinmesi güvenliyse null, değilse nedeni (Türkçe, kullanıcıya gösterilir).
 * @param {string} folder silinecek klasör
 * @param {string} root depo kökü
 */
export function deleteBlocker(folder, root) {
  const k = resolve(folder);
  const r = resolve(root);
  if (k === parse(k).root) return "diskin kökü";
  if (isWithin(r, k)) return "depo kökü ya da depoyu içeren bir klasör";
  if (!existsSync(k)) return null;
  if (readdirSync(k).length === 0) return null;
  if (existsSync(join(k, MARKUP_CHARS))) return null;
  const dist = join(r, "dist");
  if (k !== dist && isWithin(k, dist)) return null;
  return "klasör dolu ve bu betiğin çıktısı değil";
}

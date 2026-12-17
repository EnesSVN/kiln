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
export const ISARET = ".kiln-ornek";

/** `icinde`, `kok`un kendisi ya da altında mı? */
function altindaMi(icinde, kok) {
  const r = relative(kok, icinde);
  return r === "" || (!r.startsWith("..") && !isAbsolute(r));
}

/**
 * Silinmesi güvenliyse null, değilse nedeni (Türkçe, kullanıcıya gösterilir).
 * @param {string} klasor silinecek klasör
 * @param {string} root depo kökü
 */
export function silmeEngeli(klasor, root) {
  const k = resolve(klasor);
  const r = resolve(root);
  if (k === parse(k).root) return "diskin kökü";
  if (altindaMi(r, k)) return "depo kökü ya da depoyu içeren bir klasör";
  if (!existsSync(k)) return null;
  if (readdirSync(k).length === 0) return null;
  if (existsSync(join(k, ISARET))) return null;
  const dist = join(r, "dist");
  if (k !== dist && altindaMi(k, dist)) return null;
  return "klasör dolu ve bu betiğin çıktısı değil";
}

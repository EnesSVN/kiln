/**
 * Rastgele kimlik (UUID v4 biçiminde).
 *
 * `crypto.randomUUID` yalnızca güvenli bağlamda (https ya da localhost) var.
 * Editör telefondan yerel ağ adresiyle (http://192.168…) açılınca yok ve
 * ilk açılış boş ekranda kalıyordu. `crypto.getRandomValues` güvenli olmayan
 * bağlamda da var; o da yoksa Math.random — kimlik yalnızca bu tarayıcıdaki
 * kayıtları ayırıyor, güvenlik için kullanılmıyor.
 *
 * STUDIO'YA AİT. Çıktı repo'suna gitmez.
 */
export function yeniKimlik(): string {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === "function") return c.randomUUID();

  const b = new Uint8Array(16);
  if (typeof c?.getRandomValues === "function") c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40; // sürüm 4
  b[8] = (b[8] & 0x3f) | 0x80; // RFC 4122 varyantı
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

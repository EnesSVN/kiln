/**
 * Random id (in UUID v4 format).
 *
 * `crypto.randomUUID` exists only in a secure context (https or localhost).
 * When the editor was opened from a phone through a local network address
 * (http://192.168…) it was missing and the first open stayed on a blank
 * screen. `crypto.getRandomValues` exists in an insecure context too; if
 * that is missing as well, Math.random — the id only tells apart records
 * in this browser, it is not used for security.
 *
 * BELONGS TO THE STUDIO. Does not go into the output repo.
 */
export function newId(): string {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === "function") return c.randomUUID();

  const b = new Uint8Array(16);
  if (typeof c?.getRandomValues === "function") c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40; // version 4
  b[8] = (b[8] & 0x3f) | 0x80; // RFC 4122 variant
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

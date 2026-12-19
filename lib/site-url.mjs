/**
 * The editor (the publish address field's warning) and the export
 * (lib/export-core.mjs) use the same rule. A separate file because the
 * whole export code is not loaded when the editor opens; it comes only
 * with the first download.
 */

/**
 * The site's publish address, as typed in the editor → a usable form.
 * "ornek.com" → "https://ornek.com"; a trailing slash is dropped. Null if
 * empty or invalid: the caller falls back to a placeholder and the editor
 * shows a warning. A path, query or anchor is not accepted; the site is
 * published at the root.
 */
export function siteUrl(raw) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const text = raw.trim();
  const full = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  let url;
  try {
    url = new URL(full);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (!url.hostname.includes(".") && url.hostname !== "localhost") return null;
  if (url.username || url.password || url.search || url.hash || url.pathname !== "/") return null;
  return url.origin;
}

/**
 * The site's public address — the SINGLE SOURCE.
 *
 * sitemap.ts, robots.ts and metadata.metadataBase read it from here, so the
 * address can never drift between files.
 *
 * The default is the address entered in the editor. If NEXT_PUBLIC_SITE_URL
 * is set, that wins: in .env.local (this computer only, not committed to
 * git) or in your hosting platform's environment variables (Vercel,
 * Netlify). An empty value is ignored; an address written without a scheme
 * ("example.org") gets https:// in front.
 */
const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim() || {{siteUrlJs}};

export const SITE_URL = (/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).replace(/\/+$/, "");

// Stop on an invalid address with a clear error: new URL() only fails the
// build with "Invalid URL" and doesn't say which value is broken.
let path: URL;
try {
  path = new URL(SITE_URL);
} catch {
  throw new Error(`[site] Invalid public address: "${raw}". Set NEXT_PUBLIC_SITE_URL like https://example.org.`);
}

// Warn when a production build uses the placeholder address: the sitemap,
// canonical addresses and share cards would show it.
if (process.env.NODE_ENV === "production" && path.hostname === "example.com") {
  console.warn(
    "[site] The public address is still example.com. Set NEXT_PUBLIC_SITE_URL on your hosting platform, " +
      "or the sitemap and share cards will show the wrong address.",
  );
}

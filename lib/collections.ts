import { formatDate } from "./posts";
import { safeHref } from "./rich-text";
import type { Collection, CollectionCard, CollectionEntry, Image } from "./types";

/**
 * Collection entries as cards.
 *
 * A list block does not know a collection's fields, so the card is read
 * from their types: the first text field is the title, the first image the
 * picture, the first long text the summary and the first link the address;
 * with no link, a collection that gives entries pages sends the card to
 * the entry's own page, /<name>/<slug>.
 * Every other filled field becomes a small line under the summary.
 *
 * Entries are sorted newest first when the collection has a date field,
 * otherwise by their name (slug), so a file added by hand lands in a
 * predictable place.
 */
export function collectionCards(collection: Collection | undefined, lang?: string): CollectionCard[] {
  if (!collection) return [];
  const fields = Array.isArray(collection.fields) ? collection.fields : [];
  const first = (type: string) => fields.find((f) => f.type === type)?.key;
  const titleKey = first("text");
  const imageKey = first("image");
  const textKey = first("textarea");
  const linkKey = first("link");
  const dateKey = first("date");
  const used = new Set([titleKey, imageKey, textKey, linkKey]);

  const entries = [...(collection.entries ?? [])].sort((a, b) => order(a, b, dateKey));
  return entries.map((entry) => {
    const data = entry.data ?? {};
    const text = (key?: string) => {
      const v = key ? data[key] : undefined;
      return typeof v === "string" && v.trim() ? v.trim() : undefined;
    };
    const image = imageKey ? asImage(data[imageKey]) : undefined;
    // An entry file can be edited by hand or come in a zip: a link that
    // could run code (javascript:, data:) is dropped, as in a post's text.
    const link = cardHref(text(linkKey));
    const page = collection.pages ? `/${collection.name}/${encodeURIComponent(entry.slug)}` : undefined;
    const href = link ?? page;
    const details = fields
      .filter((f) => !used.has(f.key))
      .flatMap((f) => {
        const value = detailText(f.type, data[f.key], lang);
        return value ? [{ label: f.label, value }] : [];
      });
    return {
      slug: entry.slug,
      title: text(titleKey) ?? entry.slug,
      ...(text(textKey) ? { text: text(textKey) } : {}),
      ...(image ? { image } : {}),
      ...(href ? { href } : {}),
      ...(page ? { page } : {}),
      ...(link ? { link } : {}),
      details,
    };
  });
}

/**
 * A card's address: a web, mail, phone or on-site link as safeHref allows,
 * or a plain one: "www.example.com" and "example.com/about" get https://,
 * "projects/kitchen" becomes "/projects/kitchen". Any other scheme is left
 * out, so a link cannot run code.
 */
function cardHref(value?: string): string | undefined {
  if (!value) return undefined;
  const safe = safeHref(value);
  if (safe) return safe;
  const plain = value.trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(plain) || plain.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(plain)) return undefined;
  // "www.example.com" or "example.com/about" is another site, not a page of this one.
  if (/^www\./i.test(plain) || looksLikeHost(plain)) return `https://${plain}`;
  // A page of this site: from the root, so it means the same on every page.
  return plain.startsWith("#") ? plain : `/${plain}`;
}

/** "example.com", "shop.example.co.uk/x": a host name, not a file like "plan.pdf". */
function looksLikeHost(value: string): boolean {
  const host = value.split(/[/?#]/)[0];
  const tld = host.split(".").pop() ?? "";
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(host) && /^[a-z]{2,24}$/i.test(tld) && !FILE_ENDINGS.has(tld.toLowerCase());
}
const FILE_ENDINGS = new Set(["html", "htm", "php", "pdf", "jpg", "jpeg", "png", "webp", "gif", "svg", "json", "txt", "zip"]);

function order(a: CollectionEntry, b: CollectionEntry, dateKey?: string): number {
  if (dateKey) {
    const x = String(a.data?.[dateKey] ?? "");
    const y = String(b.data?.[dateKey] ?? "");
    if (x !== y) return x < y ? 1 : -1;
  }
  return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
}

function asImage(value: unknown): Image | undefined {
  if (!value || typeof value !== "object") return undefined;
  const image = value as Partial<Image>;
  return typeof image.src === "string" && image.src.trim() ? (image as Image) : undefined;
}

function detailText(type: string, value: unknown, lang?: string): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (type === "boolean") return value === true ? "✓" : undefined;
  if (type === "date" && typeof value === "string") return formatDate(value, lang);
  if (type === "number" && typeof value === "number") {
    try {
      return new Intl.NumberFormat(lang || "en").format(value);
    } catch {
      return String(value);
    }
  }
  if (typeof value === "string" || typeof value === "number") return String(value);
  return undefined;
}

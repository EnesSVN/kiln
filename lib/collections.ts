import { formatDate } from "./posts";
import type { Collection, CollectionCard, CollectionEntry, Image } from "./types";

/**
 * Collection entries as cards.
 *
 * A list block does not know a collection's fields, so the card is read
 * from their types: the first text field is the title, the first image the
 * picture, the first long text the summary and the first link the address.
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
      ...(text(linkKey) ? { href: text(linkKey) } : {}),
      details,
    };
  });
}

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

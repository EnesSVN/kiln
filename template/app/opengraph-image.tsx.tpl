import { data, pageBySlug } from "@/app/content";
import { ogCard } from "@/app/og-card";

/**
 * The home page's social media card — with the site's title and description.
 *
 * It is drawn instead of kept as a separate image file: change the title
 * and the card changes too, with no second asset to keep in sync.
 *
 * To use your own image, fill in meta.ogImage (the whole site) or the
 * page's ogImage in content/site.json; that image is then shared instead
 * of this card.
 */
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = {{titleJs}};

export default function OpengraphImage() {
  // On the second language's home page, the description written in that language.
  const home = pageBySlug({{homeSlugJs}});
  return ogCard(data.meta.title, home?.description?.trim() || data.meta.description, size);
}

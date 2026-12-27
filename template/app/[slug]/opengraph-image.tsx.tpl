import { data, pageByRoute, routeParams } from "@/app/content";
import { ogCard } from "@/app/og-card";

/**
 * The social media card of the other pages: the page name on top, the
 * site's title below. A separate image is built for every page. If the
 * page's or the site's ogImage is filled in, that is shared instead.
 */
const size = { width: 1200, height: 630 };
// No `dynamicParams = false` here: Next does not count the card's id
// ("kart") among the static params, so every page's card would be a 404.

export function generateStaticParams() {
  return routeParams({{routeLang}});
}

/**
 * The image's description (og:image:alt) is the page's own title. A fixed
 * `alt` wrote the site's title on every page.
 */
export async function generateImageMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const page = pageByRoute((await params).slug{{routeLangTail}});
  return [{ id: "kart", size, contentType: "image/png", alt: page?.title ?? data.meta.title }];
}

export default async function OpengraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const page = pageByRoute((await params).slug{{routeLangTail}});
  return ogCard(page?.title ?? data.meta.title, data.meta.title, size);
}

import { data, pageBySlug } from "../content";
import { ogCard } from "../og-card";

/**
 * Öteki sayfaların sosyal medya kartı: üstte sayfanın adı, altta sitenin
 * başlığı. Her sayfa için build sırasında ayrı bir görsel üretilir.
 * Sayfanın ya da sitenin ogImage alanı doluysa onun yerine o paylaşılır.
 */
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "{{title}}";
export const dynamicParams = false;

export function generateStaticParams() {
  return data.pages.filter((p) => p.slug).map((p) => ({ slug: p.slug }));
}

export default async function OpengraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const page = pageBySlug((await params).slug);
  return ogCard(page?.title ?? data.meta.title, data.meta.title, size);
}

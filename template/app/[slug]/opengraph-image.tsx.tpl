import { data, pageByRoute, routeParams } from "@/app/content";
import { ogCard } from "@/app/og-card";

/**
 * Öteki sayfaların sosyal medya kartı: üstte sayfanın adı, altta sitenin
 * başlığı. Her sayfa için build sırasında ayrı bir görsel üretilir.
 * Sayfanın ya da sitenin ogImage alanı doluysa onun yerine o paylaşılır.
 */
const size = { width: 1200, height: 630 };
export const dynamicParams = false;

export function generateStaticParams() {
  return routeParams({{routeLang}});
}

/**
 * Görselin açıklaması (og:image:alt) sayfanın kendi başlığı. Sabit `alt`
 * her sayfada sitenin başlığını yazıyordu.
 */
export async function generateImageMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const page = pageByRoute((await params).slug{{routeLangTail}});
  return [{ id: "kart", size, contentType: "image/png", alt: page?.title ?? data.meta.title }];
}

export default async function OpengraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const page = pageByRoute((await params).slug{{routeLangTail}});
  return ogCard(page?.title ?? data.meta.title, data.meta.title, size);
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EntryView } from "@/lib/EntryView";
import { collectionCards } from "@/lib/collections";
import { Render } from "@/lib/render";
import { collections, data, homeOf, languagesFor, notFoundChrome } from "@/app/content";

type Props = { params: Promise<{ slug: string }> };

/**
 * The page of each entry of one collection, at /<collection>/<entry>: the
 * entry's file in content/collections/ is built as static HTML, between
 * the site's shared blocks (menu, footer). Adding a file adds a page.
 */
const NAME = {{collectionNameJs}};
const cards = () => collectionCards(collections().find((c) => c.name === NAME), data.meta.lang);

/** The text as one line, cut at a word, for the page's description. */
function summary(text?: string): string | undefined {
  const line = text?.replace(/\s+/g, " ").trim();
  if (!line) return undefined;
  if (line.length <= 160) return line;
  const cut = [...line].slice(0, 157).join("");
  const space = cut.lastIndexOf(" ");
  return `${space > 100 ? cut.slice(0, space) : cut}…`;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return cards().map((card) => ({ slug: card.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const card = cards().find((c) => c.slug === slug);
  if (!card) return {};
  const title = `${card.title} | ${data.meta.title}`;
  const description = summary(card.text) || data.meta.description;
  const image = card.image?.src && !/\.svg($|[?#])/i.test(card.image.src) ? card.image.src : data.meta.ogImage;
  return {
    title,
    description,
    alternates: { canonical: card.page },
    openGraph: {
      title,
      description,
      url: card.page,
      siteName: data.meta.title,
      type: "article",
      ...(image ? { images: [{ url: image, alt: image === card.image?.src ? card.image?.alt || title : title }] } : {}),
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function EntryPage({ params }: Props) {
  const { slug } = await params;
  const card = cards().find((c) => c.slug === slug);
  if (!card) notFound();
  const { before, after } = notFoundChrome();
  // The language switch in the menu leads to the home pages.
  const languages = languagesFor(homeOf(data.meta.lang));
  return (
    <>
      <Render nodes={before} lang={data.meta.lang} languages={languages} />
      <EntryView card={card} lang={data.meta.lang} />
      <Render nodes={after} lang={data.meta.lang} languages={languages} />
    </>
  );
}

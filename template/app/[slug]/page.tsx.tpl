import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Render } from "@/lib/render";
import {
  blogPostingJsonLd,
  data,
  jsonLdHtml,
  pageBySlug,
  pageMetadata,
  postFor,
  posts,
} from "../content";

type Props = { params: Promise<{ slug: string }> };

/**
 * Ana sayfa dışındaki sayfalar: content/site.json'daki her sayfa kendi
 * adresinde ("/hakkimizda") build sırasında statik HTML olarak üretilir.
 * Listede olmayan adres 404 verir.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return data.pages.filter((p) => p.slug).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = pageBySlug((await params).slug);
  return page ? pageMetadata(page) : {};
}

export default async function Page({ params }: Props) {
  const page = pageBySlug((await params).slug);
  if (!page) notFound();
  const jsonLd = blogPostingJsonLd(page);
  return (
    <>
      <Render nodes={page.nodes} lang={data.meta.lang} posts={posts} post={postFor(page)} />
      {jsonLd ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
      ) : null}
    </>
  );
}

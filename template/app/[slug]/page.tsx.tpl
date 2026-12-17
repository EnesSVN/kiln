import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Render } from "@/lib/render";
import {
  blogPostingJsonLd,
  jsonLdHtml,
  languagesFor,
  pageByRoute,
  pageLang,
  pageMetadata,
  postFor,
  postsFor,
  routeParams,
} from "@/app/content";

type Props = { params: Promise<{ slug: string }> };

/**
 * Ana sayfa dışındaki sayfalar: content/site.json'daki her sayfa kendi
 * adresinde ("/hakkimizda") build sırasında statik HTML olarak üretilir.
 * Listede olmayan adres 404 verir.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return routeParams({{routeLang}});
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = pageByRoute((await params).slug{{routeLangTail}});
  return page ? pageMetadata(page) : {};
}

export default async function Page({ params }: Props) {
  const page = pageByRoute((await params).slug{{routeLangTail}});
  if (!page) notFound();
  const jsonLd = blogPostingJsonLd(page);
  return (
    <>
      <Render
        nodes={page.nodes}
        lang={pageLang(page)}
        posts={postsFor(page)}
        post={postFor(page)}
        languages={languagesFor(page)}
      />
      {jsonLd ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
      ) : null}
    </>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Render } from "@/lib/render";
import {
  blogPostingJsonLd,
  collections,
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
 * Every page other than the home page: each page in content/site.json is
 * built as static HTML at its own address ("/about"). Any address that is
 * not in the list returns a 404.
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
        collections={collections()}
      />
      {jsonLd ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
      ) : null}
    </>
  );
}

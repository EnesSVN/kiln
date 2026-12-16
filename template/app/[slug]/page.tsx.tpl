import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Render } from "@/lib/render";
import { data, pageBySlug } from "../content";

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
  if (!page) return {};
  const title = `${page.title} | ${data.meta.title}`;
  const description = page.description || data.meta.description;
  return {
    title,
    description,
    alternates: { canonical: `/${page.slug}` },
    openGraph: {
      title,
      description,
      type: "website",
      ...(data.meta.ogImage ? { images: [data.meta.ogImage] } : {}),
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function Page({ params }: Props) {
  const page = pageBySlug((await params).slug);
  if (!page) notFound();
  return <Render nodes={page.nodes} lang={data.meta.lang} />;
}

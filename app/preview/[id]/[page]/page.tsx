import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { demoIds, loadDemo } from "@/lib/demos";
import { findPage } from "@/lib/pages";
import { DemoView, demoMeta } from "../../DemoGorunumu";

/** Çok sayfalı demoların ana sayfa dışındaki sayfaları ("/preview/mimarlik/studyo"). */
export function generateStaticParams() {
  return demoIds().flatMap((id) =>
    (loadDemo(id)?.pages ?? []).filter((p) => p.slug).map((p) => ({ id, page: p.slug })),
  );
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: PageProps<"/preview/[id]/[page]">): Promise<Metadata> {
  const { id, page } = await params;
  const site = loadDemo(id);
  if (!site || !findPage(site, page)) return {};
  return demoMeta(site, page);
}

export default async function DemoPage({ params }: PageProps<"/preview/[id]/[page]">) {
  const { id, page } = await params;
  const site = loadDemo(id);
  if (!site || !page || !findPage(site, page)) notFound();
  return <DemoView id={id} site={site} slug={page} />;
}

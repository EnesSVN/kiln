import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { demoIds, loadDemo } from "@/lib/demos";
import { sayfaBul } from "@/lib/pages";
import { DemoGorunumu, demoBasligi } from "../../DemoGorunumu";

/** Çok sayfalı demoların ana sayfa dışındaki sayfaları ("/preview/mimarlik/studyo"). */
export function generateStaticParams() {
  return demoIds().flatMap((id) =>
    (loadDemo(id)?.pages ?? []).filter((p) => p.slug).map((p) => ({ id, sayfa: p.slug })),
  );
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: PageProps<"/preview/[id]/[sayfa]">): Promise<Metadata> {
  const { id, sayfa } = await params;
  const site = loadDemo(id);
  if (!site || !sayfaBul(site, sayfa)) return {};
  return demoBasligi(site, sayfa);
}

export default async function DemoSayfasi({ params }: PageProps<"/preview/[id]/[sayfa]">) {
  const { id, sayfa } = await params;
  const site = loadDemo(id);
  if (!site || !sayfa || !sayfaBul(site, sayfa)) notFound();
  return <DemoGorunumu id={id} site={site} slug={sayfa} />;
}

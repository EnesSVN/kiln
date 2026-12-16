import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { demoIds, loadDemo } from "@/lib/demos";
import { DemoGorunumu, demoBasligi } from "../DemoGorunumu";

/** Her demo build zamanında statik sayfaya dönüşür. Öteki sayfaları: [sayfa]/. */
export function generateStaticParams() {
  return demoIds().map((id) => ({ id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/preview/[id]">): Promise<Metadata> {
  const { id } = await params;
  const site = loadDemo(id);
  if (!site) return {};
  return demoBasligi(site, "");
}

export default async function PreviewPage({ params }: PageProps<"/preview/[id]">) {
  const { id } = await params;
  const site = loadDemo(id);
  if (!site) notFound();
  return <DemoGorunumu id={id} site={site} slug="" />;
}

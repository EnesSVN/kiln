import { demoIds, loadDemo } from "@/lib/demos";
import { allNodes } from "@/lib/pages";
import { PreviewList } from "./PreviewList";

/**
 * The list of demos. The actual preview is at /preview/[id].
 *
 * The page title was a fixed "Önizlemeler — Kiln". The tab title is
 * produced on the server and cannot see the interface language; a neutral
 * name that carries both languages was kept, and the text inside the page
 * is translated in PreviewList.
 */
export const metadata = { title: "Kiln — demo" };

/** The site's cover image: the first photo found (hero or gallery). */
function coverImage(value: unknown): string | undefined {
  if (Array.isArray(value)) {
    for (const d of value) {
      const k = coverImage(d);
      if (k) return k;
    }
    return undefined;
  }
  if (!value || typeof value !== "object") return undefined;
  const o = value as Record<string, unknown>;
  if (typeof o.src === "string" && /^\/.+\.(jpe?g|png|webp)$/i.test(o.src)) return o.src;
  for (const v of Object.values(o)) {
    const k = coverImage(v);
    if (k) return k;
  }
  return undefined;
}

export default function PreviewIndex() {
  const demos = demoIds().map((id) => {
    const site = loadDemo(id);
    return {
      id,
      title: site?.meta.title ?? id,
      description: site?.meta.description ?? "",
      page: site?.pages.length ?? 0,
      block: site ? new Set(allNodes(site).map((n) => n.id)).size : 0,
      cover: site ? coverImage(site.pages.map((p) => p.nodes.map((n) => n.props))) : undefined,
    };
  });

  return <PreviewList demos={demos} />;
}

import landing from "@/data/landing-tr.json";
import { blocks } from "@/blocks";
import { demoIds, loadDemo } from "./demos";
import { allNodes } from "./pages";
import { postSummaries } from "./posts";
import { parseSite } from "./schema";
import type { Collection, LanguageLink, PostSummary, SiteNode } from "./types";

/**
 * Sample nodes for thumbnails.
 *
 * We DON'T WRITE separate sample text for each block: the blocks already
 * appear with real content in the demos. Taking the sample from there both
 * avoids repetition and guarantees the thumbnail shows a result that can
 * really be produced — an image shot with made-up props would quietly
 * start lying when the block changes.
 *
 * Runs only ON THE SERVER (lib/demos.ts uses node:fs).
 */

/** The order of the registry in blocks/index.ts — the same as the order in the drawer. */
export function thumbTypes(): string[] {
  return Object.keys(blocks);
}

/** If the same type appears in several demos, the fullest sample wins. */
function richer(a: SiteNode, b: SiteNode): SiteNode {
  return JSON.stringify(b.props).length > JSON.stringify(a.props).length ? b : a;
}

function everyNode(): SiteNode[] {
  const nodes: SiteNode[] = [...allNodes(parseSite(landing))];
  for (const id of demoIds()) {
    const site = loadDemo(id);
    if (site) nodes.push(...allNodes(site));
  }
  return nodes;
}

/**
 * Adjustments for thumbnails.
 *
 * Map: the Contact block loads a live embed address. Since the screenshot
 * is taken in a headless browser, the map service cannot find WebGL and
 * renders an error box, and that box ended up in the thumbnail. The
 * thumbnail's job is to show the block's LAYOUT; it needs no live map.
 */
function forThumb(node: SiteNode): SiteNode {
  /*
    Features: in the three-row sample the frame cut the second row's image in
    the middle, leaving a meaningless strip of colour at the bottom of the
    thumbnail. The heading and the first row are enough to show the block's
    layout.
    */
  if (node.type === "Features" && Array.isArray(node.props.items)) {
    return { ...node, props: { ...node.props, items: node.props.items.slice(0, 1) } };
  }
  if (node.type !== "Contact") return node;
  return {
    ...node,
    props: { ...node.props, mapEmbedUrl: "/demo/harita.svg" },
  };
}

/*
  Thumbnails are shot in the editor's default language (Turkish): the
  samples come from the Turkish landing page and the demos, and Render gets
  the same language so fixed texts like the date and "Devamını oku" do not
  stay English.
  */
export const THUMB_LANG = "tr";

export function thumbSample(type: string): SiteNode | null {
  let best: SiteNode | null = null;
  for (const node of everyNode()) {
    if (node.type !== type) continue;
    best = best ? richer(best, node) : node;
  }
  if (best) return forThumb(best);
  /*
    A block that appears in no demo: the language switch only makes sense on
    a bilingual site. It had no sample, /thumb/LanguageSwitch gave a 404, and
    that is why `npm run thumbs` stopped without writing any file.
    */
  if (type === "LanguageSwitch") {
    return { id: "lang", type, props: { align: "center", display: "codes" } } as SiteNode;
  }
  return null;
}

/**
 * The post list and the post header take their data from the site's
 * posts, not from the block itself (lib/render.tsx). Their thumbnails came
 * out empty: the sample posts come from the first demo that has posts.
 */
export function thumbPosts(): PostSummary[] {
  for (const id of demoIds()) {
    const site = loadDemo(id);
    if (!site) continue;
    const posts = postSummaries(site.pages);
    if (posts.length) return posts;
  }
  return [];
}

/** The collections of the first demo that has any: the collection list's thumbnail shows real entries. */
export function thumbCollections(): Collection[] {
  for (const id of demoIds()) {
    const site = loadDemo(id);
    if (site?.collections?.length) return site.collections;
  }
  return [];
}

/** Two languages for the language switch thumbnail. */
export const THUMB_LANGS: LanguageLink[] = [
  { lang: "tr", href: "/", current: true },
  { lang: "en", href: "/en", current: false },
];


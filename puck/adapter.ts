import type { Data } from "@puckeditor/core";
// Relative path: the tests run this file from the tsc output, where "@/" does not resolve.
import { HOME_PAGE, writePageNodes } from "../lib/pages";
import { slotKeys } from "../lib/slots.mjs";
import type { Site, SiteNode } from "@/lib/types";

/**
 * Site <-> Puck Data translation.
 *
 * The only difference between the two shapes is where the id sits:
 *   Site : { id, type, props }        — id OUTSIDE the props
 *   Puck : { type, props: { ...props, id } } — id INSIDE the props
 *
 * Bending the schema to Puck's shape would be easy, but the output JSON
 * would then be tied to Puck. The translation stays here, at the boundary.
 *
 * NOTE: "id" is a reserved prop name in blocks. If a block really takes an
 * `id` prop, this translation swallows it.
 */

/**
 * Puck edits ONE page at a time: that page's blocks go onto the canvas.
 * meta, tokens and the other pages are carried in the Site and put back
 * as they were.
 */
export function siteToPuckData(site: Site, slug: string = HOME_PAGE): Data {
  const page = site.pages.find((p) => p.slug === slug) ?? site.pages[0];
  return {
    root: { props: {} },
    content: page.nodes.map(toPuckItem),
    zones: {},
  };
}

/**
 * One block in Puck's shape. A block that holds other blocks (Columns)
 * keeps them in its slot props; they are translated the same way, all the
 * way down.
 */
function toPuckItem(n: SiteNode): { type: string; props: Record<string, unknown> } {
  const props: Record<string, unknown> = { ...n.props, id: n.id };
  for (const key of slotKeys(n.type)) {
    props[key] = Array.isArray(n.props[key]) ? (n.props[key] as SiteNode[]).map(toPuckItem) : [];
  }
  return { type: n.type, props };
}

/** A Puck item back to a site block; slots inside it too. */
function fromPuckItem(item: { type: unknown; props?: unknown }, slug: string, i: number, prefix = ""): SiteNode {
  const { id, ...props } = (item.props ?? {}) as Record<string, unknown> & { id?: string };
  const type = item.type as string;
  // An item without an id (old or hand-written data). "${type}-${index}"
  // could collide with the block at the same position on another page and
  // make it look like a "shared block": the id carries the page's address
  // too. Not random, so it stays the same on every change.
  const nodeId = typeof id === "string" && id ? id : fallbackId(type, slug, i) + prefix;
  for (const key of slotKeys(type)) {
    const children = props[key];
    props[key] = Array.isArray(children)
      ? children.map((c, j) => fromPuckItem(c as { type: unknown; props?: unknown }, slug, j, `-${nodeId}-${key}`))
      : [];
  }
  return { id: nodeId, type, props };
}

/** A unique id, within the page and across pages, for a block without one. */
export function fallbackId(type: string, slug: string, order: number): string {
  return slug === HOME_PAGE ? `${type}-${order}` : `${type}-s-${slug}-${order}`;
}

/**
 * A canvas change -> Site. Shared blocks (the menu and footer that sit on
 * other pages with the same id) are written there too
 * (lib/pages.ts · writePageNodes).
 */
export function puckDataToSite(data: Data, base: Site, slug: string = HOME_PAGE): Site {
  const content = data.content ?? [];

  const nodes: SiteNode[] = content.map((item, i) => fromPuckItem(item, slug, i));

  return writePageNodes(base, slug, nodes);
}

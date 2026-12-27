"use client";

import { useSyncExternalStore } from "react";
import { sameLangPages, langLinks, pagePath } from "./pages-core.mjs";
import { postSummaries } from "./posts";
import type { Collection, LanguageLink, PostSummary, Site } from "./types";

/**
 * The site's pages — the live copy the link field reads.
 *
 * Why a separate store? The link field (puck/fields/LinkField.tsx) runs
 * inside Puck and sees only the OPEN page's data. To suggest the other
 * pages and their sections to a user typing "/hakkimizda" or "/surec#sss"
 * into a menu, the rest of the site is needed too. The same pattern as
 * lock-store: the source data is Site.pages, this store is its summary.
 *
 * Belongs to the studio; does not go into the export.
 */

export type PageSummary = {
  slug: string;
  title: string;
  /** "/" ya da "/hakkimizda". */
  path: string;
  /** The section ids on the page (anchorId). */
  anchors: string[];
  /** Block count — shown by the pages panel. */
  blocks: number;
};

export type PagesState = {
  /** The slug of the page open in the editor. */
  active: string;
  pages: PageSummary[];
  /** Ids of blocks on the open page that are also on other pages. */
  sharedIds: string[];
  /**
   * Blog posts, newest first — read by the "Blog posts" block and the "Post
   * header" on the canvas. In the downloaded project Render gives the same
   * summary.
   */
  posts: PostSummary[];
  /** The open page's summary if it is a post. */
  activePost?: PostSummary;
  /** The open page's language switch — empty on a one-language site. */
  langs: LanguageLink[];
  /** The site's collections with their entries — read by the collection list on the canvas. */
  collections: Collection[];
};

/** One empty list for every site without collections, so the identity check below holds. */
const NO_COLLECTIONS: Collection[] = [];
const EMPTY: PagesState = { active: "", pages: [], sharedIds: [], posts: [], langs: [], collections: NO_COLLECTIONS };

let status: PagesState = EMPTY;
const subscribers = new Set<() => void>();

/** Extracts the summary from the site; the editor calls it on every placement and page operation. */
export function setPages(site: Site | null, active: string): void {
  const prev = status;
  if (!site) {
    status = EMPTY;
  } else {
    const open = site.pages.find((p) => p.slug === active);
    const key = (n: { type: string; id: string }) => `${n.type}\u0000${n.id}`;
    // On a bilingual site the list holds only the posts in the open page's language.
    const posts = postSummaries(sameLangPages(site.pages, active, site.meta));
    const others = new Set(
      site.pages.filter((p) => p.slug !== active).flatMap((p) => p.nodes.map(key)),
    );
    status = {
      active,
      pages: site.pages.map((p) => ({
        slug: p.slug,
        title: p.title,
        path: pagePath(p.slug),
        blocks: p.nodes.length,
        anchors: [
          ...new Set(
            p.nodes
              .map((n) => (n.props as { anchorId?: unknown }).anchorId)
              .filter((a): a is string => typeof a === "string" && a.trim().length > 0),
          ),
        ].sort(),
      })),
      sharedIds: (open?.nodes ?? []).filter((n) => others.has(key(n))).map((n) => n.id),
      posts,
      activePost: posts.find((y) => y.slug === active),
      langs: langLinks(site.pages, active, site.meta),
      collections: site.collections ?? NO_COLLECTIONS,
    };
  }
  // Called on every key press; if the summary did not change, the fields should not redraw.
  // Collections are compared by identity: they can hold megabytes of image
  // data, and the editor gives them a new array only when they change.
  const { collections: prevCollections, ...prevRest } = prev;
  const { collections: nextCollections, ...nextRest } = status;
  if (prevCollections === nextCollections && JSON.stringify(prevRest) === JSON.stringify(nextRest)) {
    status = prev;
    return;
  }
  subscribers.forEach((f) => f());
}

export function usePages(): PagesState {
  return useSyncExternalStore(
    (f) => {
      subscribers.add(f);
      return () => subscribers.delete(f);
    },
    () => status,
    () => EMPTY,
  );
}

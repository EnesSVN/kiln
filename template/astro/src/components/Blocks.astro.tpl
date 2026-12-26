---
import { blocks } from "@/blocks";
import { appearanceAttributes } from "@/lib/appearance";
{{islandImports}}import type { LanguageLink, PostSummary, SiteNode } from "@/lib/types";
import { collections, data } from "../content";
import { collectionCards } from "@/lib/collections";


interface Props {
  nodes: SiteNode[];
  posts: PostSummary[];
  post?: PostSummary;
  /** The page's language; otherwise the site's language. */
  lang?: string;
  /** Rows of the language switch (on a bilingual site). */
  languages?: LanguageLink[];
}

const { nodes, posts, post, languages = [] } = Astro.props;
const lang = Astro.props.lang ?? data.meta.lang;

/**
 * A page's blocks, in order. Each block becomes plain HTML at build time.
 *
 * posts and post are not data from a block in site.json; they come from
 * the site itself (lib/posts.ts): the post list wants every post, the post
 * header wants the open page's post. Only those two blocks receive them.
 * The same goes for languages: only the language switch gets it.
 *
 * lang comes AFTER THE SPREAD so block data cannot override the site's
 * language. id is passed as a prop too: the mobile menu builds a unique
 * #id target on the page.
 *
 * A carousel, if there is one, is drawn separately below with
 * client:visible: it comes alive in the browser once it scrolls into view.
 * No other block ships JavaScript to the browser.
 */
function extraProps(type: string, props: Record<string, unknown>) {
  if (type === "BlogList") return { posts };
  if (type === "CollectionList") {
    return { cards: collectionCards(collections().find((c) => c.name === props.collection), lang) };
  }
  if (type === "PostHeader") return { post };
  if (type === "LanguageSwitch") return { languages };
  return {};
}
---

{
  nodes.map((n) => {
    const Block = blocks[n.type];
    if (!Block) return null;
    const g = appearanceAttributes(n.props.appearance);
    return g ? (
      <div {...g}>
        {{{islandBranches}}<Block id={n.id} {...n.props} {...extraProps(n.type, n.props)} lang={lang} />}
      </div>
    ) : (
      {{islandBranches}}<Block id={n.id} {...n.props} {...extraProps(n.type, n.props)} lang={lang} />
    );
  })
}

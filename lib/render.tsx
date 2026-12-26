import { blocks } from "@/blocks";
import { appearanceAttributes } from "./appearance";
import { collectionCards } from "./collections";
import type { Collection, LanguageLink, PostSummary, SiteNode } from "./types";

/**
 * A short renderer: looks up each node's block in the registry and
 * renders it with its props.
 *
 * posts and post are not a block's data in site.json; they come from the
 * site itself (lib/posts.ts): the post list wants every post, the post
 * header wants the current page's post. Only those two blocks get them;
 * the others never see them.
 *
 * languages: the page's languages and its counterpart in the other
 * language; only the language switch block gets it. Empty on a
 * single-language site.
 *
 * collections: the site's collections with their entries; a collection
 * list block gets the cards of the collection it names.
 *
 * custom: your own blocks, used only while editing. In this project
 * they are registered in blocks/index.ts, so this prop is never passed.
 */
export function Render({
  nodes,
  lang,
  posts,
  post,
  languages,
  collections,
  custom,
}: {
  nodes: SiteNode[];
  lang?: string;
  posts?: PostSummary[];
  post?: PostSummary;
  languages?: LanguageLink[];
  collections?: Collection[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  custom?: Record<string, React.ComponentType<any>>;
}) {
  return (
    <>
      {nodes.map((n) => {
        const Block = blocks[n.type] ?? custom?.[n.type];
        if (!Block) {
          if (process.env.NODE_ENV !== "production") {
            console.warn(`[render] unknown block: ${n.type}`);
          }
          return null;
        }
        // id is passed as a prop too: some blocks (the mobile menu) need it to
        // create a unique CSS target (#id) on the page.
        //
        // lang comes AFTER the spread: block data cannot override the site's
        // language. Blocks use it only for their own built-in text
        // (lib/block-text.ts); nothing the site owner writes depends on it.
        const extra =
          n.type === "BlogList"
            ? { posts: posts ?? [] }
            : n.type === "PostHeader"
              ? { post }
              : n.type === "LanguageSwitch"
                ? { languages: languages ?? [] }
                : n.type === "CollectionList"
                  ? { cards: collectionCards(collections?.find((c) => c.name === n.props.collection), lang) }
                  : null;
        const block = <Block key={n.id} id={n.id} {...n.props} {...extra} lang={lang} />;
        // No appearance settings, no wrapper: older pages stay exactly the same.
        const g = appearanceAttributes(n.props.appearance as Parameters<typeof appearanceAttributes>[0]);
        return g ? (
          <div key={n.id} {...g}>
            {block}
          </div>
        ) : (
          block
        );
      })}
    </>
  );
}

import { createElement, type ReactNode } from "react";
import { blocks } from "@/blocks";
import { appearanceAttributes } from "./appearance";
import type { SiteNode } from "./types";

/**
 * Renders the blocks inside another block (a column's content).
 *
 * The same steps as the page renderer, without the page-only extras
 * (blog posts, language links): the blocks allowed inside a column do not
 * use them. The registry is read when rendering, not when the module
 * loads, so the import cycle blocks → Columns → here → blocks is harmless.
 */
export function NodeList({ nodes, lang }: { nodes: SiteNode[]; lang?: string }) {
  return (
    <>
      {nodes.map((n) => {
        const Block = blocks[n.type];
        if (!Block) return null;
        const block = <Block key={n.id} id={n.id} {...n.props} lang={lang} />;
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

/**
 * A slot's content, whatever form it arrives in: saved child blocks on the
 * site, or, in the editor, the drop zone the editor passes in their place
 * (a component).
 */
export function SlotContent({ value, lang, className }: { value: unknown; lang?: string; className?: string }): ReactNode {
  if (typeof value !== "function") {
    // An empty column still takes its place in the grid, so the next one
    // does not slide into it.
    const nodes = (Array.isArray(value) ? value : []).filter(
      (n): n is SiteNode => Boolean(n) && typeof n === "object" && typeof (n as SiteNode).type === "string",
    );
    return (
      <div className={className}>
        <NodeList nodes={nodes} lang={lang} />
      </div>
    );
  }
  return createElement(value as (p: { className?: string; minEmptyHeight?: number }) => ReactNode, {
    className,
    minEmptyHeight: 96,
  });
}

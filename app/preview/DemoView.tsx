import { withoutEntryPages } from "@/lib/collections-core.mjs";
import { fontVariablesFor } from "@/lib/fonts";
import { homePage, sameLangPages, langLinks, previewNodes, pageDescription, pageTitle, findPage, pageLang } from "@/lib/pages";
import { postSummaries } from "@/lib/posts";
import { Render } from "@/lib/render";
import { tokensToCss } from "@/lib/tokens";
import type { Site } from "@/lib/types";

/**
 * One page of a demo — shared by /preview/[id] and /preview/[id]/[page].
 *
 * Links between pages are turned into preview addresses
 * (lib/pages.ts · previewNodes); "/studyo" does not exist at the
 * studio's root.
 */
export function DemoView({ id, site, slug }: { id: string; site: Site; slug: string }) {
  const nodes = previewNodes(site, slug, (target, anchor) =>
    `/preview/${id}${target ? `/${target}` : ""}${anchor ? `#${anchor}` : ""}`,
  );
  // Links in the post list go to preview addresses too.
  const path = (target: string) => `/preview/${id}${target ? `/${target}` : ""}`;
  const posts = postSummaries(sameLangPages(site.pages, slug, site.meta), path);
  const locale = pageLang(slug, site.meta);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: tokensToCss(site.tokens) }} />
      {/*
        The demos are Turkish and the studio shell is English: <html lang> in the
        root layout can hold only one value, so the page declares its own
        language here. An element-level lang is valid HTML; both screen readers
        and text-transform respect it.
        */}
      <div lang={locale} className={`${fontVariablesFor(site.tokens.font)} min-h-screen bg-[var(--c-bg)] font-[family-name:var(--font-body)] text-[length:var(--fs-body)] text-[color:var(--c-fg)]`}>
        <Render
          nodes={nodes}
          lang={locale}
          posts={posts}
          post={posts.find((y) => y.slug === slug)}
          languages={langLinks(site.pages, slug, site.meta, path)}
          collections={withoutEntryPages(site.collections)}
        />
      </div>
    </>
  );
}

/** The page's tab title and description — the same rule as in the downloaded site. */
export function demoMeta(site: Site, slug: string): { title: string; description: string } {
  const page = findPage(site, slug) ?? homePage(site);
  return { title: pageTitle(site, page), description: pageDescription(site, page) };
}

"use client";

import { withoutEntryPages } from "@/lib/collections-core.mjs";
import { useEffect, useState } from "react";
import { blocks } from "@/blocks";
import { BlockBoundary } from "@/lib/block-boundary";
import { fontVariablesFor } from "@/lib/fonts";
import { ui } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { HOME_PAGE, sameLangPages, langLinks, previewNodes, findPage, pageLang } from "@/lib/pages";
import { customBlockCss, compileCustomBlocks } from "@/lib/custom-block";
import { postSummaries } from "@/lib/posts";
import { Render } from "@/lib/render";
import { hasClientScript } from "@/puck/client-script";
import { loadImages, loadSite } from "@/lib/storage";
import { tokensToCss } from "@/lib/tokens";
import type { Site } from "@/lib/types";

/**
 * A full-screen preview of the site being worked on.
 *
 * The "Preview" button used to go to /preview (the demo list): the user
 * could not see their own page anywhere outside the canvas. This page
 * renders the active site from browser storage without the editor shell.
 *
 * It has to be a client component — the data is in localStorage (the
 * images in IndexedDB), and the server cannot see it.
 * So is the editor itself; that is why this opens no new client boundary.
 *
 * Which page: ?page=studyo (otherwise the home page). The editor's preview
 * button opens the page being edited; links between pages are turned into
 * this address too, so the menu can be used to browse in the preview.
 */
export default function CurrentPreview() {
  const lang = useLang();
  const [site, setSite] = useState<Site | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [slug, setSlug] = useState(HOME_PAGE);
  // Custom blocks: compiled in the browser and passed to Render (lib/custom-block.ts).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [custom, setCustom] = useState<{ components: Record<string, React.ComponentType<any>>; css: string }>({
    components: {},
    css: "",
  });

  useEffect(() => {
    let cancelled = false;
    const saved = loadSite();
    // useSearchParams needs a Suspense boundary; the address is read only on open.
    setSlug(new URLSearchParams(window.location.search).get("page") ?? HOME_PAGE);
    // In the record, images are kept as IndexedDB references; bring them back first.
    void (async () => {
      const resolved = saved ? (await loadImages(saved)).site : null;
      if (resolved?.custom?.length) {
        // If compiling fails, the page is still drawn, without the custom blocks:
        // before, the preview stayed completely empty.
        try {
          const { compiled } = await compileCustomBlocks(resolved.custom, Object.keys(blocks));
          const css = await customBlockCss(compiled.map((b) => b.sourceText)).catch(() => "");
          if (cancelled) return;
          setCustom({ components: Object.fromEntries(compiled.map((b) => [b.name, b.Component])), css });
        } catch (err) {
          console.warn("[custom] could not compile the custom blocks", err);
        }
      }
      if (cancelled) return;
      setSite(resolved);
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /*
    Set the visibility observer up again AFTER the blocks are rendered.
    The root layout's inline script runs while the page loads; at that moment
    there is no content here yet (localStorage is read on the client), so
    every scroll-triggered block stayed at opacity:0 and the page looked
    completely empty. The observer logic exists once, in the layout; here it
    is only called again.
    */
  useEffect(() => {
    if (site) (window as unknown as { __kilnReveal?: () => void }).__kilnReveal?.();
  }, [site]);

  if (!loaded) return null;

  // If the address of a deleted page is opened, the home page is shown.
  const page = site ? (findPage(site, slug) ?? findPage(site, HOME_PAGE)) : undefined;

  if (!site || !page || page.nodes.length === 0) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center gap-3 p-8 text-center">
        <h1 className="text-lg font-semibold">{ui(lang, "previewEmptyTitle")}</h1>
        <p className="text-sm text-[#5a5a5a]">{ui(lang, "previewEmptyBody")}</p>
        <a
          href="/edit"
          className="rounded border border-[#c3c8ce] px-3 py-1.5 text-sm hover:border-[#181818]"
        >
          {ui(lang, "openEditor")}
        </a>
      </main>
    );
  }

  const path = (target: string) => `/preview/current${target ? `?page=${encodeURIComponent(target)}` : ""}`;
  const posts = postSummaries(sameLangPages(site.pages, page.slug, site.meta), path);
  const locale = pageLang(page.slug, site.meta);
  const langs = langLinks(site.pages, page.slug, site.meta, path);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `${tokensToCss(site.tokens)}\n${custom.css}` }} />
      <div
        lang={locale}
        className={`${fontVariablesFor(site.tokens.font)} min-h-screen bg-[var(--c-bg)] font-[family-name:var(--font-body)] text-[length:var(--fs-body)] text-[color:var(--c-fg)]`}
      >
        {/* Every block is in its own error boundary: if one blows up, the rest of the page shows. */}
        {previewNodes(site, page.slug, (target, anchor) =>
          `/preview/current${target ? `?page=${encodeURIComponent(target)}` : ""}${anchor ? `#${anchor}` : ""}`,
        ).map((n) => (
          <BlockBoundary key={n.id} name={n.type} lang={lang}>
            <Render
              // The page is drawn on the client: the blocks' inline scripts do not run
              // here, React only gave a warning.
              nodes={[hasClientScript(n.type) ? { ...n, props: { ...n.props, clientRender: true } } : n]}
              lang={locale}
              posts={posts}
              post={posts.find((y) => y.slug === page.slug)}
              languages={langs}
              collections={withoutEntryPages(site.collections)}
              custom={custom.components}
            />
          </BlockBoundary>
        ))}
      </div>
    </>
  );
}

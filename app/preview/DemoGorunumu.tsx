import { fontVariablesFor } from "@/lib/fonts";
import { homePage, sameLangPages, langLinks, previewNodes, pageDescription, pageTitle, findPage, pageLang } from "@/lib/pages";
import { postSummaries } from "@/lib/posts";
import { Render } from "@/lib/render";
import { tokensToCss } from "@/lib/tokens";
import type { Site } from "@/lib/types";

/**
 * Bir demonun bir sayfası — /preview/[id] ve /preview/[id]/[page] ortak.
 *
 * Sayfalar arası bağlantılar önizleme adreslerine çevriliyor
 * (lib/pages.ts · onizlemeDugumleri); "/studyo" studio'nun kökünde yok.
 */
export function DemoView({ id, site, slug }: { id: string; site: Site; slug: string }) {
  const nodes = previewNodes(site, slug, (target, anchor) =>
    `/preview/${id}${target ? `/${target}` : ""}${anchor ? `#${anchor}` : ""}`,
  );
  // Yazı listesindeki bağlantılar da önizleme adreslerine gidiyor.
  const path = (target: string) => `/preview/${id}${target ? `/${target}` : ""}`;
  const posts = postSummaries(sameLangPages(site.pages, slug, site.meta), path);
  const locale = pageLang(slug, site.meta);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: tokensToCss(site.tokens) }} />
      {/*
        Demolar Türkçe, studio kabuğu İngilizce: <html lang> kök layout'ta
        tek değer taşıyabildiği için sayfa kendi dilini burada bildiriyor.
        Eleman düzeyindeki lang geçerli HTML; hem ekran okuyucu hem de
        text-transform bunu dikkate alıyor.
      */}
      <div lang={locale} className={`${fontVariablesFor(site.tokens.font)} min-h-screen bg-[var(--c-bg)] font-[family-name:var(--font-body)] text-[length:var(--fs-body)] text-[color:var(--c-fg)]`}>
        <Render
          nodes={nodes}
          lang={locale}
          posts={posts}
          post={posts.find((y) => y.slug === slug)}
          languages={langLinks(site.pages, slug, site.meta, path)}
        />
      </div>
    </>
  );
}

/** Sayfanın sekme başlığı ve açıklaması — indirilen sitedeki kuralın aynısı. */
export function demoMeta(site: Site, slug: string): { title: string; description: string } {
  const page = findPage(site, slug) ?? homePage(site);
  return { title: pageTitle(site, page), description: pageDescription(site, page) };
}

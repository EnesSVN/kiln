import { fontVariablesFor } from "@/lib/fonts";
import { anaSayfa, onizlemeDugumleri, sayfaAciklamasi, sayfaBasligi, sayfaBul } from "@/lib/pages";
import { postSummaries } from "@/lib/posts";
import { Render } from "@/lib/render";
import { tokensToCss } from "@/lib/tokens";
import type { Site } from "@/lib/types";

/**
 * Bir demonun bir sayfası — /preview/[id] ve /preview/[id]/[sayfa] ortak.
 *
 * Sayfalar arası bağlantılar önizleme adreslerine çevriliyor
 * (lib/pages.ts · onizlemeDugumleri); "/studyo" studio'nun kökünde yok.
 */
export function DemoGorunumu({ id, site, slug }: { id: string; site: Site; slug: string }) {
  const nodes = onizlemeDugumleri(site, slug, (hedef, capa) =>
    `/preview/${id}${hedef ? `/${hedef}` : ""}${capa ? `#${capa}` : ""}`,
  );
  // Yazı listesindeki bağlantılar da önizleme adreslerine gidiyor.
  const yazilar = postSummaries(site.pages, (hedef) => `/preview/${id}/${hedef}`);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: tokensToCss(site.tokens) }} />
      {/*
        Demolar Türkçe, studio kabuğu İngilizce: <html lang> kök layout'ta
        tek değer taşıyabildiği için sayfa kendi dilini burada bildiriyor.
        Eleman düzeyindeki lang geçerli HTML; hem ekran okuyucu hem de
        text-transform bunu dikkate alıyor.
      */}
      <div lang={site.meta.lang} className={`${fontVariablesFor(site.tokens.font)} min-h-screen bg-[var(--c-bg)] font-[family-name:var(--font-body)] text-[length:var(--fs-body)] text-[color:var(--c-fg)]`}>
        <Render
          nodes={nodes}
          lang={site.meta.lang}
          posts={yazilar}
          post={yazilar.find((y) => y.slug === slug)}
        />
      </div>
    </>
  );
}

/** Sayfanın sekme başlığı ve açıklaması — indirilen sitedeki kuralın aynısı. */
export function demoBasligi(site: Site, slug: string): { title: string; description: string } {
  const sayfa = sayfaBul(site, slug) ?? anaSayfa(site);
  return { title: sayfaBasligi(site, sayfa), description: sayfaAciklamasi(site, sayfa) };
}

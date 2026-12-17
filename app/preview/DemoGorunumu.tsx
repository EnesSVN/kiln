import { fontVariablesFor } from "@/lib/fonts";
import { anaSayfa, ayniDildekiler, dilBaglantilari, onizlemeDugumleri, sayfaAciklamasi, sayfaBasligi, sayfaBul, sayfaDili } from "@/lib/pages";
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
  const adres = (hedef: string) => `/preview/${id}${hedef ? `/${hedef}` : ""}`;
  const yazilar = postSummaries(ayniDildekiler(site.pages, slug, site.meta), adres);
  const dil = sayfaDili(slug, site.meta);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: tokensToCss(site.tokens) }} />
      {/*
        Demolar Türkçe, studio kabuğu İngilizce: <html lang> kök layout'ta
        tek değer taşıyabildiği için sayfa kendi dilini burada bildiriyor.
        Eleman düzeyindeki lang geçerli HTML; hem ekran okuyucu hem de
        text-transform bunu dikkate alıyor.
      */}
      <div lang={dil} className={`${fontVariablesFor(site.tokens.font)} min-h-screen bg-[var(--c-bg)] font-[family-name:var(--font-body)] text-[length:var(--fs-body)] text-[color:var(--c-fg)]`}>
        <Render
          nodes={nodes}
          lang={dil}
          posts={yazilar}
          post={yazilar.find((y) => y.slug === slug)}
          languages={dilBaglantilari(site.pages, slug, site.meta, adres)}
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

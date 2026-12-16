import { fontVariablesFor } from "@/lib/fonts";
import { onizlemeDugumleri, sayfaBul } from "@/lib/pages";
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
        <Render nodes={nodes} lang={site.meta.lang} />
      </div>
    </>
  );
}

/** Sayfanın sekme başlığı: ana sayfada site başlığı, ötekilerde "Sayfa | Site". */
export function demoBasligi(site: Site, slug: string): { title: string; description: string } {
  const sayfa = sayfaBul(site, slug);
  return {
    title: slug && sayfa ? `${sayfa.title} | ${site.meta.title}` : site.meta.title,
    description: sayfa?.description || site.meta.description,
  };
}

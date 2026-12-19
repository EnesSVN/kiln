"use client";

import { useEffect, useState } from "react";
import { blocks } from "@/blocks";
import { BlokSinir } from "@/lib/blok-sinir";
import { fontVariablesFor } from "@/lib/fonts";
import { ui } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { ANA_SAYFA, ayniDildekiler, dilBaglantilari, onizlemeDugumleri, sayfaBul, sayfaDili } from "@/lib/pages";
import { ozelBlokCss, ozelBloklariDerle } from "@/lib/ozel-blok";
import { postSummaries } from "@/lib/posts";
import { Render } from "@/lib/render";
import { istemciBetikli } from "@/puck/istemci-betik";
import { gorselleriYukle, loadSite } from "@/lib/storage";
import { tokensToCss } from "@/lib/tokens";
import type { Site } from "@/lib/types";

/**
 * Üzerinde çalışılan sitenin tam ekran önizlemesi.
 *
 * "Önizleme" düğmesi /preview'e (demo listesine) gidiyordu: kullanıcı kendi
 * sayfasını tuval dışında hiçbir yerde göremiyordu. Bu sayfa tarayıcı
 * deposundaki aktif siteyi editör kabuğu olmadan render ediyor.
 *
 * İstemci bileşeni olmak zorunda — veri localStorage'da (görseller
 * IndexedDB'de), sunucu göremiyor.
 * Editörün kendisi de öyle; bu yüzden yeni bir client sınırı açmıyor.
 *
 * Hangi sayfa: ?sayfa=studyo (yoksa ana sayfa). Editörün önizleme düğmesi
 * düzenlenen sayfayı açıyor; sayfalar arası bağlantılar da bu adrese
 * çevriliyor ki önizlemede menüden gezilebilsin.
 */
export default function CurrentPreview() {
  const lang = useLang();
  const [site, setSite] = useState<Site | null>(null);
  const [yuklendi, setYuklendi] = useState(false);
  const [slug, setSlug] = useState(ANA_SAYFA);
  // Kendi blokları: tarayıcıda derlenip Render'a veriliyor (lib/ozel-blok.ts).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [ozel, setOzel] = useState<{ bilesenler: Record<string, React.ComponentType<any>>; css: string }>({
    bilesenler: {},
    css: "",
  });

  useEffect(() => {
    let iptal = false;
    const kayitli = loadSite();
    // useSearchParams bir Suspense sınırı istiyor; adres yalnızca açılışta okunuyor.
    setSlug(new URLSearchParams(window.location.search).get("sayfa") ?? ANA_SAYFA);
    // Görseller kayıtta IndexedDB başvurusu olarak duruyor; önce geri getir.
    void (async () => {
      const cozulen = kayitli ? (await gorselleriYukle(kayitli)).site : null;
      if (cozulen?.custom?.length) {
        // Derleme düşerse sayfa yine çiziliyor, kendi blokları olmadan:
        // önceden önizleme bomboş kalıyordu.
        try {
          const { derlenen } = await ozelBloklariDerle(cozulen.custom, Object.keys(blocks));
          const css = await ozelBlokCss(derlenen.map((b) => b.kaynak)).catch(() => "");
          if (iptal) return;
          setOzel({ bilesenler: Object.fromEntries(derlenen.map((b) => [b.ad, b.Bilesen])), css });
        } catch (err) {
          console.warn("[ozel] kendi blokları derlenemedi", err);
        }
      }
      if (iptal) return;
      setSite(cozulen);
      setYuklendi(true);
    })();
    return () => {
      iptal = true;
    };
  }, []);

  /*
    Bloklar basıldıktan SONRA görünürlük gözlemcisini yeniden kur.
    Kök layout'un satır içi script'i sayfa yüklenirken çalışıyor; burada
    içerik o an henüz yok (localStorage istemcide okunuyor), dolayısıyla
    scroll tetiklemeli her blok opacity:0'da kalıp sayfa bomboş
    görünüyordu. Gözlemci mantığı layout'ta tek nüsha; burada yalnızca
    yeniden çağrılıyor.
  */
  useEffect(() => {
    if (site) (window as unknown as { __kilnReveal?: () => void }).__kilnReveal?.();
  }, [site]);

  if (!yuklendi) return null;

  // Silinmiş bir sayfanın adresi açıldıysa ana sayfa gösteriliyor.
  const sayfa = site ? (sayfaBul(site, slug) ?? sayfaBul(site, ANA_SAYFA)) : undefined;

  if (!site || !sayfa || sayfa.nodes.length === 0) {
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

  const adres = (hedef: string) => `/preview/current${hedef ? `?sayfa=${encodeURIComponent(hedef)}` : ""}`;
  const yazilar = postSummaries(ayniDildekiler(site.pages, sayfa.slug, site.meta), adres);
  const dil = sayfaDili(sayfa.slug, site.meta);
  const diller = dilBaglantilari(site.pages, sayfa.slug, site.meta, adres);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `${tokensToCss(site.tokens)}\n${ozel.css}` }} />
      <div
        lang={dil}
        className={`${fontVariablesFor(site.tokens.font)} min-h-screen bg-[var(--c-bg)] font-[family-name:var(--font-body)] text-[length:var(--fs-body)] text-[color:var(--c-fg)]`}
      >
        {/* Her blok kendi hata sınırında: biri patlarsa geri kalan sayfa görünür. */}
        {onizlemeDugumleri(site, sayfa.slug, (hedef, capa) =>
          `/preview/current${hedef ? `?sayfa=${encodeURIComponent(hedef)}` : ""}${capa ? `#${capa}` : ""}`,
        ).map((n) => (
          <BlokSinir key={n.id} ad={n.type} lang={lang}>
            <Render
              // Sayfa istemcide çiziliyor: blokların satır içi betiği burada
              // çalışmaz, React yalnızca uyarı veriyordu.
              nodes={[istemciBetikli(n.type) ? { ...n, props: { ...n.props, istemciCizimi: true } } : n]}
              lang={dil}
              posts={yazilar}
              post={yazilar.find((y) => y.slug === sayfa.slug)}
              languages={diller}
              custom={ozel.bilesenler}
            />
          </BlokSinir>
        ))}
      </div>
    </>
  );
}

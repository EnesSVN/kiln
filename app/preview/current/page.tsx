"use client";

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
 * Hangi sayfa: ?page=studyo (yoksa ana sayfa). Editörün önizleme düğmesi
 * düzenlenen sayfayı açıyor; sayfalar arası bağlantılar da bu adrese
 * çevriliyor ki önizlemede menüden gezilebilsin.
 */
export default function CurrentPreview() {
  const lang = useLang();
  const [site, setSite] = useState<Site | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [slug, setSlug] = useState(HOME_PAGE);
  // Kendi blokları: tarayıcıda derlenip Render'a veriliyor (lib/custom-block.ts).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [custom, setCustom] = useState<{ components: Record<string, React.ComponentType<any>>; css: string }>({
    components: {},
    css: "",
  });

  useEffect(() => {
    let cancelled = false;
    const saved = loadSite();
    // useSearchParams bir Suspense sınırı istiyor; adres yalnızca açılışta okunuyor.
    setSlug(new URLSearchParams(window.location.search).get("page") ?? HOME_PAGE);
    // Görseller kayıtta IndexedDB başvurusu olarak duruyor; önce geri getir.
    void (async () => {
      const resolved = saved ? (await loadImages(saved)).site : null;
      if (resolved?.custom?.length) {
        // Derleme düşerse sayfa yine çiziliyor, kendi blokları olmadan:
        // önceden önizleme bomboş kalıyordu.
        try {
          const { compiled } = await compileCustomBlocks(resolved.custom, Object.keys(blocks));
          const css = await customBlockCss(compiled.map((b) => b.sourceText)).catch(() => "");
          if (cancelled) return;
          setCustom({ components: Object.fromEntries(compiled.map((b) => [b.name, b.Component])), css });
        } catch (err) {
          console.warn("[ozel] kendi blokları derlenemedi", err);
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

  if (!loaded) return null;

  // Silinmiş bir sayfanın adresi açıldıysa ana sayfa gösteriliyor.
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
        {/* Her blok kendi hata sınırında: biri patlarsa geri kalan sayfa görünür. */}
        {previewNodes(site, page.slug, (target, anchor) =>
          `/preview/current${target ? `?page=${encodeURIComponent(target)}` : ""}${anchor ? `#${anchor}` : ""}`,
        ).map((n) => (
          <BlockBoundary key={n.id} name={n.type} lang={lang}>
            <Render
              // Sayfa istemcide çiziliyor: blokların satır içi betiği burada
              // çalışmaz, React yalnızca uyarı veriyordu.
              nodes={[hasClientScript(n.type) ? { ...n, props: { ...n.props, clientRender: true } } : n]}
              lang={locale}
              posts={posts}
              post={posts.find((y) => y.slug === page.slug)}
              languages={langs}
              custom={custom.components}
            />
          </BlockBoundary>
        ))}
      </div>
    </>
  );
}

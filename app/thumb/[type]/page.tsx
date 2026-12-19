import { notFound } from "next/navigation";
import { fontVariablesFor } from "@/lib/fonts";
import { PRESETS } from "@/lib/presets";
import { Render } from "@/lib/render";
import { THUMB_DIL, THUMB_DILLER, thumbPosts, thumbSample, thumbTypes } from "@/lib/thumb-samples";
import { tokensToCss } from "@/lib/tokens";

/**
 * Tek bloğu izole eden çerçeve. scripts/thumbs.mjs bu sayfanın ekran
 * görüntüsünü alıp public/thumbs/<Blok>.webp üretir; başka hiçbir yerden
 * link verilmez ve ZIP'e girmez.
 *
 * Çerçeve varsayılan 1024x640 (320x200 ile aynı en boy oranı); küçük
 * öğeler için betik daha dar bir çerçeve veriyor. Kırpma betikte değil burada, çünkü
 * ekran görüntüsü aracı kırpma yapamıyor. Genişlik 1024 çünkü Tailwind'in
 * en geniş kırılımı lg (1024px) — düzen masaüstü kalıyor ama içerik küçük
 * resimde daha büyük görünüyor.
 */
function frameCss(w: number, h: number): string {
  return `
html, body { margin: 0; padding: 0; background: var(--c-bg); }
#kiln-thumb {
  width: ${w}px;
  height: ${h}px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  /* Sığıyorsa ortalar, taşıyorsa üstten hizalar — "safe" tam olarak bu. */
  justify-content: safe center;
  background: var(--c-bg);
  /* Ekrana sabitlenen bloklar (WhatsApp) pencereye değil çerçeveye göre
     konumlansın. Headless Chrome dar pencereyi büyütebiliyor; düğme o zaman
     kadrajın dışına düşüp küçük resim bomboş çıkıyordu. */
  transform: translateZ(0);
}
/* Dil seçici tek satır "TR / EN": çekmecedeki küçük boyda bile seçilsin diye
   büyütülüyor. Düzeni değiştirmiyor, yalnızca ölçeği. */
[data-blok="LanguageSwitch"] ul { zoom: 3; }
/* Menü blokları ince bir şerit; altına sayfa iskeleti konuyor ki küçük
   resim boş bir kutu değil, üstünde o menü olan bir sayfa gibi okunsun. */
.kiln-iskelet {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 28px;
  padding: 56px 64px;
  border-top: 1px solid color-mix(in srgb, var(--c-fg) 10%, transparent);
  background: color-mix(in srgb, var(--c-fg) 3%, var(--c-bg));
}
.kiln-iskelet span {
  display: block;
  height: 28px;
  border-radius: 14px;
  background: color-mix(in srgb, var(--c-fg) 10%, transparent);
}
/* Animasyon kapalı: ekran görüntüsü IntersectionObserver'ın zamanlamasına
   bağlı olmamalı, yoksa bloklar rastgele yarı saydam çıkar. */
[data-anim] {
  opacity: 1 !important;
  transform: none !important;
  filter: none !important;
  transition: none !important;
  animation: none !important;
}
/* Geliştirme modundaki Next rozeti kadraja girmesin. */
nextjs-portal { display: none !important; }
`;
}

/** Ölçüler betikten geliyor; saçma değerler kadrajı bozmasın diye sınırlı. */
function sayi(v: string | string[] | undefined, varsayilan: number, alt: number, ust: number): number {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isFinite(n) && n >= alt && n <= ust ? Math.round(n) : varsayilan;
}

const THUMB_TOKENS =
  PRESETS.find((p) => p.id === "sade")?.tokens ?? PRESETS[0].tokens;

export const dynamicParams = false;

export function generateStaticParams() {
  return thumbTypes().map((type) => ({ type }));
}

export default async function ThumbPage({
  params,
  searchParams,
}: PageProps<"/thumb/[type]">) {
  const { type } = await params;
  const q = await searchParams;
  const node = thumbSample(type);
  if (!node) notFound();

  // Küçük bir öğe (WhatsApp düğmesi, dil seçici) için betik daha küçük bir
  // çerçeve istiyor; dar çerçeve küçük resimde ölçeği büyütüyor.
  const w = sayi(q?.w, 1024, 320, 1600);
  const h = sayi(q?.h, 640, 120, 1200);

  return (
    <>
      <style
        dangerouslySetInnerHTML={{
          __html: `${tokensToCss(THUMB_TOKENS)}\n${frameCss(w, h)}`,
        }}
      />
      <div
        id="kiln-thumb"
        data-blok={node.type}
        className={`${fontVariablesFor(THUMB_TOKENS.font)} font-[family-name:var(--font-body)] text-[length:var(--fs-body)] text-[color:var(--c-fg)]`}
      >
        <Render
          nodes={[node]}
          lang={THUMB_DIL}
          posts={node.type === "BlogList" ? thumbPosts() : undefined}
          post={node.type === "PostHeader" ? thumbPosts()[0] : undefined}
          languages={node.type === "LanguageSwitch" ? THUMB_DILLER : undefined}
        />
        {node.type.startsWith("Header") ? (
          <div className="kiln-iskelet" aria-hidden="true">
            <span style={{ width: "58%", height: 56, borderRadius: 18 }} />
            <span style={{ width: "40%" }} />
            <span style={{ width: "46%" }} />
            <span style={{ width: 200, height: 56, borderRadius: 28, marginTop: 12 }} />
          </div>
        ) : null}
      </div>
    </>
  );
}

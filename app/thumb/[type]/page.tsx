import { notFound } from "next/navigation";
import { fontVariablesFor } from "@/lib/fonts";
import { PRESETS } from "@/lib/presets";
import { Render } from "@/lib/render";
import { THUMB_LANG, THUMB_LANGS, thumbCollections, thumbPosts, thumbSample, thumbTypes } from "@/lib/thumb-samples";
import { tokensToCss } from "@/lib/tokens";

/**
 * A frame that isolates a single block. scripts/thumbs.mjs takes a
 * screenshot of this page and produces public/thumbs/<Block>.webp; nothing
 * else links to it and it does not go into the ZIP.
 *
 * The frame is 1024x640 by default (the same aspect ratio as 320x200); for
 * small items the script gives a narrower frame. The cropping is here, not
 * in the script, because the screenshot tool cannot crop. The width is
 * 1024 because Tailwind's widest breakpoint is lg (1024px) — the layout
 * stays desktop, but the content looks larger in the thumbnail.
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
  /* Centres if it fits, aligns to the top if it overflows — that is exactly what "safe" does. */
  justify-content: safe center;
  background: var(--c-bg);
  /* Blocks fixed to the screen (WhatsApp) are positioned relative to the
     frame, not the window. Headless Chrome may enlarge a narrow window; the
     button then fell outside the shot and the thumbnail came out empty. */
  transform: translateZ(0);
}
/* The language switch is a single line "TR / EN": it is enlarged so it
   reads even at the drawer's small size. Only the scale changes, not the
   layout. */
[data-block="LanguageSwitch"] ul { zoom: 3; }
/* Menu blocks are a thin strip; a page skeleton is put under them so the
   thumbnail reads as a page with that menu on top, not an empty box. */
.kiln-skeleton {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 28px;
  padding: 56px 64px;
  border-top: 1px solid color-mix(in srgb, var(--c-fg) 10%, transparent);
  background: color-mix(in srgb, var(--c-fg) 3%, var(--c-bg));
}
.kiln-skeleton span {
  display: block;
  height: 28px;
  border-radius: 14px;
  background: color-mix(in srgb, var(--c-fg) 10%, transparent);
}
/* Animation is off: the screenshot must not depend on the timing of
   IntersectionObserver, or blocks come out randomly half-transparent. */
[data-anim] {
  opacity: 1 !important;
  transform: none !important;
  filter: none !important;
  transition: none !important;
  animation: none !important;
}
/* Keep the Next badge of development mode out of the shot. */
nextjs-portal { display: none !important; }
`;
}

/** The sizes come from the script; clamped so silly values don't break the frame. */
function num(v: string | string[] | undefined, fallback: number, alt: number, max: number): number {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isFinite(n) && n >= alt && n <= max ? Math.round(n) : fallback;
}

const THUMB_TOKENS =
  PRESETS.find((p) => p.id === "plain")?.tokens ?? PRESETS[0].tokens;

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

  // For a small item (WhatsApp button, language switch) the script asks for a
  // smaller frame; a narrow frame enlarges the scale in the thumbnail.
  const w = num(q?.w, 1024, 320, 1600);
  const h = num(q?.h, 640, 120, 1200);

  return (
    <>
      <style
        dangerouslySetInnerHTML={{
          __html: `${tokensToCss(THUMB_TOKENS)}\n${frameCss(w, h)}`,
        }}
      />
      <div
        id="kiln-thumb"
        data-block={node.type}
        className={`${fontVariablesFor(THUMB_TOKENS.font)} font-[family-name:var(--font-body)] text-[length:var(--fs-body)] text-[color:var(--c-fg)]`}
      >
        <Render
          nodes={[node]}
          lang={THUMB_LANG}
          posts={node.type === "BlogList" ? thumbPosts() : undefined}
          post={node.type === "PostHeader" ? thumbPosts()[0] : undefined}
          languages={node.type === "LanguageSwitch" ? THUMB_LANGS : undefined}
          collections={node.type === "CollectionList" ? thumbCollections() : undefined}
        />
        {node.type.startsWith("Header") ? (
          <div className="kiln-skeleton" aria-hidden="true">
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

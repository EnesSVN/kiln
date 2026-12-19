import { bt } from "@/lib/block-text";
import { resp } from "@/lib/responsive";
import { Media } from "@/lib/Media";
import { Reveal } from "@/lib/Reveal";
import { container, frame, heading } from "@/lib/styles";
import type { Animation, Image, Responsive } from "@/lib/types";

export type VideoProps = {
  /**
   * Bölüm kimliği — HTML id niteliği. Sayfa içi çapa bağlantıları
   * (#hizmetler) buna bağlanır. Boşsa nitelik hiç basılmaz.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /** YouTube ya da Vimeo sayfa adresi; tarayıcının adres çubuğundaki hâli yeter. */
  url: string;
  /** Oynat'a basılmadan önce görünen kapak (16/9). Boşsa düz koyu zemin. */
  poster?: Image;
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** Sitenin dili; Render veriyor. Sabit metinler için. */
  lang?: string;
};

/**
 * Sayfa adresinden gömme adresi çıkarır. Tanınmayan adreste null.
 *
 * YouTube için youtube-nocookie kullanılıyor: oynat'a basılana kadar
 * ziyaretçi zaten hiçbir şey yüklemiyor, basıldıktan sonra da çerezleri
 * azaltan alan adı devrede. Vimeo'da aynı işi dnt=1 yapıyor.
 */
export function videoEmbedUrl(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\./, "").replace(/^m\./, "");
  const segments = u.pathname.split("/").filter(Boolean);

  let yt: string | null = null;
  if (host === "youtu.be") yt = segments[0] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (segments[0] === "watch") yt = u.searchParams.get("v");
    else if (["embed", "shorts", "live"].includes(segments[0] ?? "")) yt = segments[1] ?? null;
  }
  if (yt && /^[\w-]{6,}$/.test(yt)) {
    return `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0`;
  }

  let vimeo: string | undefined;
  if (host === "vimeo.com") vimeo = segments.find((p) => /^\d+$/.test(p));
  else if (host === "player.vimeo.com" && segments[0] === "video") vimeo = segments[1];
  if (vimeo && /^\d+$/.test(vimeo)) {
    return `https://player.vimeo.com/video/${vimeo}?autoplay=1&dnt=1`;
  }
  return null;
}

/** srcdoc içine giden metin: HTML özel karakterleri kaçırılıyor. */
function escape(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/*
  <style> içindeki CSS dizesi. Orada HTML kaçışı çözülmüyor: "&" "&#38;"
  olarak kalıyor ve sorgu dizeli kapak adresi bozuluyordu. CSS kaçışı
  kullanılıyor; "<" de kaçırılıyor ki </style> ile dışarı çıkılamasın.
*/
function cssString(s: string): string {
  return s.replace(/[\\"'<>\n\r\f]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `);
}

/**
 * Video — YouTube ya da Vimeo, JavaScript'siz önizlemeyle.
 *
 * Oynatıcı sayfa açılırken YÜKLENMİYOR. iframe'in içi önce srcdoc ile
 * gelen küçük bir sayfa: kapak ve oynat düğmesi. Düğme gömme adresine
 * giden düz bir bağlantı; tıklanınca iframe o adrese gidiyor ve video
 * başlıyor. Ne istemci bileşeni ne script var, ziyaretçi oynat'a basana
 * kadar video servisine tek istek gitmiyor.
 *
 * srcdoc içindeki siyah ve beyaz tema rengi değil oynatıcının kendi
 * yüzeyi: tema değişkenleri iframe'in içine geçmiyor ve oynat düğmesi her
 * kapağın üstünde okunmalı.
 */
export function Video({
  anchorId,
  title,
  subtitle,
  url,
  poster,
  padding,
  animation,
  lang,
}: VideoProps) {
  const embedUrl = videoEmbedUrl(url ?? "");
  const playLabel = escape(bt(lang, "playVideo"));
  /* Editörde başlık metin değil, tuvalde yazılabilir bir öğe olarak
     geliyor; iframe'in title niteliğine o zaman sözlükteki ad yazılıyor. */
  const frameTitle = typeof title === "string" && title ? title : bt(lang, "videoPlayer");
  const cover = poster?.src ? `background-image:url("${cssString(poster.src)}");` : "";
  const srcDoc =
    `<!doctype html><style>html,body{margin:0;height:100%}` +
    `a{display:grid;place-items:center;height:100%;background:#111 center/cover no-repeat;${cover}}` +
    `span{display:grid;place-items:center;width:72px;height:72px;border-radius:50%;` +
    `background:rgba(0,0,0,.65);color:#fff;font:28px/1 sans-serif;padding-left:6px;box-sizing:border-box}` +
    `a:hover span,a:focus-visible span{background:rgba(0,0,0,.85)}` +
    `b{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}</style>` +
    `<a href="${embedUrl ? escape(embedUrl) : "#"}"><span aria-hidden="true">&#9654;</span><b>${playLabel}</b></a>`;

  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className={`${container} flex flex-col gap-[var(--space-lg)]`}>
        {title || subtitle ? (
          <div className="flex flex-col gap-[var(--space)]">
            {title ? (
              <h2 className={`${heading} text-[length:var(--fs-h2)] text-balance`}>{title}</h2>
            ) : null}
            {subtitle ? (
              <p className="whitespace-pre-line max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
                {subtitle}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className={frame}>
          {embedUrl ? (
            <iframe
              srcDoc={srcDoc}
              title={frameTitle}
              loading="lazy"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              className="aspect-video w-full border-0"
            />
          ) : (
            /* Adres girilmemiş ya da tanınmadı: kapak (ya da yer tutucu) görünsün. */
            <Media
              image={poster}
              lang={lang}
              className="aspect-video w-full object-cover"
              width={1600}
              height={900}
              sizes="(min-width: 1200px) 1200px, 100vw"
            />
          )}
        </div>
      </Reveal>
    </section>
  );
}

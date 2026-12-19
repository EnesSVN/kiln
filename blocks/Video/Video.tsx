import { bt } from "@/lib/block-text";
import { resp } from "@/lib/responsive";
import { Media } from "@/lib/Media";
import { Reveal } from "@/lib/Reveal";
import { container, frame, heading } from "@/lib/styles";
import type { Animation, Image, Responsive } from "@/lib/types";

export type VideoProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /** The YouTube or Vimeo page URL; what the browser's address bar shows is enough. */
  url: string;
  /** The cover shown before play is pressed (16/9). If empty, a plain dark background. */
  poster?: Image;
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** The site's language, passed in by Render. Used for built-in text. */
  lang?: string;
};

/**
 * Turns a page URL into an embed URL. Returns null for an unknown URL.
 *
 * YouTube uses youtube-nocookie: nothing loads until the visitor presses
 * play, and after that the reduced-cookie domain is used. On Vimeo dnt=1
 * does the same job.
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

/** Text that goes into srcdoc: HTML special characters are escaped. */
function escape(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/*
  A CSS string inside <style>. HTML escapes are not decoded there: "&"
  stayed as "&#38;" and cover URLs with a query string broke. CSS escapes
  are used instead; "<" is escaped too so </style> cannot break out.
*/
function cssString(s: string): string {
  return s.replace(/[\\"'<>\n\r\f]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `);
}

/**
 * Video — YouTube or Vimeo, with a preview that needs no JavaScript.
 *
 * The player is NOT loaded with the page. The iframe first shows a tiny
 * page passed in through srcdoc: the cover and a play button. The button
 * is a plain link to the embed URL; clicking it sends the iframe there and
 * the video starts. No client component, no script, and not a single
 * request goes to the video service until the visitor presses play.
 *
 * The black and white inside srcdoc are not theme colours but the player's
 * own surface: theme variables do not reach inside the iframe, and the play
 * button has to stay readable on any cover.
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
  /* In the editor the title arrives as an element you can type into on the
     canvas, not as text; the iframe's title attribute then uses the built-in name. */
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
            /* No URL entered, or it was not recognised: show the cover (or the placeholder). */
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

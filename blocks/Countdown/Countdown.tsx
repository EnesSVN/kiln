import { bt } from "@/lib/block-text";
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { btnPrimary, container, heading, surface } from "@/lib/styles";
import type { Animation, Link, Responsive } from "@/lib/types";

export type CountdownProps = {
  /**
   * Section identity — the HTML id attribute. In-page anchor links
   * (#services) point here. When empty the attribute is not printed at all.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /** Target day: YYYY-MM-DD. */
  date: string;
  /** Target time: HH:MM, 24-hour. When empty, start of the day (00:00). */
  time?: string;
  /**
   * UTC offset of the place where the time is written: "+03:00" for Turkey. The
   * count lands on the same moment for every visitor; the visitor's own time
   * zone does not matter.
   */
  offset?: string;
  /** Text shown in place of the counter when time is up. */
  endedText?: string;
  /** Button under the counter. When its address is empty, it does not appear. */
  cta?: Link;
  /** The site's language; Render passes it. For fixed strings. */
  lang?: string;
  /** Where the page is drawn in the browser (the editor canvas), the countdown script is left out. */
  clientRender?: boolean;
  /** When not given, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
};

const DATE = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const OFFSET = /^[+-](0\d|1[0-4]):(00|30|45)$/;

/**
 * Target moment (ms) or null. A day not on the calendar ("2027-02-30"), a
 * broken time or offset returns null; the block then prints no counter and
 * the editor warns.
 */
export function countdownTarget(date: unknown, time?: unknown, offset?: unknown): number | null {
  if (typeof date !== "string" || !DATE.test(date)) return null;
  const hours = typeof time === "string" && time.trim() ? time.trim() : "00:00";
  const diff = typeof offset === "string" && offset.trim() ? offset.trim() : "+00:00";
  if (!TIME.test(hours) || !OFFSET.test(diff)) return null;
  const an = Date.parse(`${date}T${hours}:00${diff}`);
  // Date.parse shifts 31 February to 3 March; reading the day back reveals it.
  if (Number.isNaN(an) || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) return null;
  return an;
}

/** Remaining time as days/hours/minutes/seconds. If past, all zero. */
export function timeLeft(target: number, now: number) {
  const s = Math.max(0, Math.floor((target - now) / 1000));
  return { day: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 };
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/**
 * Runs once per page and updates every countdown on the page once a second.
 * The target moment is in data-target (ms). When time is up, the boxes are
 * hidden and the closing text is shown.
 */
export const COUNTDOWN_SCRIPT = `(function(){
if(window.__kilnCountdown)return;window.__kilnCountdown=1;
function pad(n){return n<10?"0"+n:""+n}
function tick(){document.querySelectorAll("[data-kiln-countdown]").forEach(function(box){
var left=Math.max(0,+box.getAttribute("data-target")-Date.now()),s=Math.floor(left/1e3);
function put(unit,v){var e=box.querySelector('[data-kiln-countdown-unit="'+unit+'"]');if(e&&e.textContent!==v)e.textContent=v}
put("days",""+Math.floor(s/86400));put("hours",pad(Math.floor(s%86400/3600)));put("minutes",pad(Math.floor(s%3600/60)));put("seconds",pad(s%60));
var ended=left<=0,boxes=box.querySelector("[data-kiln-countdown-boxes]"),done=box.querySelector("[data-kiln-countdown-ended]");
if(boxes)boxes.hidden=ended;if(done)done.hidden=!ended})}
tick();setInterval(tick,1000);
})();`;

/**
 * Countdown — time left until an event or the end of a campaign.
 *
 * The numbers are computed when the page is rendered, then an inline script
 * updates them every second. No client component (rule 6). With JavaScript
 * off, the numbers stay at their value from when the page was generated; so
 * the target day and time are always shown in writing too.
 *
 * The boxes are NOT announced to screen readers as a live region: a number
 * read out every second would make the rest of the page impossible to listen
 * to. The screen reader reads the written date.
 */
export function Countdown({
  anchorId,
  title,
  subtitle,
  date,
  time,
  offset,
  endedText,
  cta,
  lang,
  padding,
  animation,
  clientRender,
}: CountdownProps) {
  const target = countdownTarget(date, time, offset);
  const remaining = target === null ? null : timeLeft(target, Date.now());
  const done = target !== null && target <= Date.now();
  /*
    The written date is in the target's OWN local time: the day and time are
    formatted in UTC exactly as written. Converted to the visitor's time zone,
    an event written as "19:00" would show as "01:00" from another country.
  */
  const withLabel =
    target === null
      ? ""
      : new Intl.DateTimeFormat(lang || "en", {
          dateStyle: "long",
          ...(typeof time === "string" && time.trim() ? { timeStyle: "short" as const } : {}),
          timeZone: "UTC",
        }).format(new Date(`${date}T${typeof time === "string" && time.trim() ? time.trim() : "00:00"}:00Z`));
  const units = remaining
    ? ([
        ["days", String(remaining.day), bt(lang, "countdownDays")],
        ["hours", pad2(remaining.hours), bt(lang, "countdownHours")],
        ["minutes", pad2(remaining.minutes), bt(lang, "countdownMinutes")],
        ["seconds", pad2(remaining.seconds), bt(lang, "countdownSeconds")],
      ] as const)
    : [];
  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className={`${container} flex flex-col items-center gap-[var(--space)] text-center`}>
        {title ? <h2 className={`${heading} text-[length:var(--fs-h2)] text-balance`}>{title}</h2> : null}
        {subtitle ? (
          <p className="whitespace-pre-line max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
            {subtitle}
          </p>
        ) : null}
        {target !== null ? (
          <div data-kiln-countdown="" data-target={target} className="flex flex-col items-center gap-[var(--space)]">
            <div
              data-kiln-countdown-boxes=""
              hidden={done}
              aria-hidden="true"
              className="mt-[calc(var(--space)/2)] grid grid-cols-4 gap-[calc(var(--space)/2)] sm:gap-[var(--space)]"
            >
              {units.map(([name, value, label]) => (
                <div key={name} className={`${surface} flex min-w-[4.5rem] flex-col items-center px-2 py-[var(--space)] sm:min-w-[6rem]`}>
                  {/* The second can tick over between the server and the browser; the
                      script corrects the number anyway, so React should not warn about it. */}
                  <span
                    suppressHydrationWarning
                    data-kiln-countdown-unit={name}
                    className="font-[family-name:var(--font-heading)] text-[length:var(--fs-h2)] font-semibold leading-[1.15] tabular-nums text-[color:var(--c-primary)]"
                  >
                    {value}
                  </span>
                  <span className="text-[length:var(--fs-body)] text-[color:var(--c-muted)]">{label}</span>
                </div>
              ))}
            </div>
            <p
              data-kiln-countdown-ended=""
              hidden={!done}
              className="text-[length:var(--fs-h3)] font-medium text-[color:var(--c-fg)]"
            >
              {endedText}
            </p>
            <p className="text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
              <time dateTime={new Date(target).toISOString()}>{withLabel}</time>
            </p>
          </div>
        ) : null}
        {cta?.label && cta.href ? (
          <a href={cta.href} className={`${btnPrimary} mt-[calc(var(--space)/2)]`}>
            {cta.label}
          </a>
        ) : null}
      </Reveal>
      {target !== null && !clientRender ? <script dangerouslySetInnerHTML={{ __html: COUNTDOWN_SCRIPT }} /> : null}
    </section>
  );
}

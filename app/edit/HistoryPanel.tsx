import { useState } from "react";
import { type Lang, ui } from "@/lib/i18n";
import type { VersionSummary } from "@/lib/storage";
import { buttonClass, primaryButtonClass } from "./edit-utils";

/**
 * Version history panel — the site's earlier states, taking a named
 * version, going back to a state and deleting versions.
 *
 * Versions live in lib/storage.ts; the panel holds the list and the form,
 * the actions come from the page's hooks (useSiteActions). The list is
 * passed in: when a version is restored or taken, the page refreshes it.
 */
const section = "border-b border-[#ececee] px-5 py-5";
const hint = "text-[11px] leading-snug text-[#8b949e]";
const control =
  "w-full rounded border border-[#e4e4e7] bg-white px-2 py-1.5 text-[13px] text-[#18181b] outline-none focus:border-[#6366f1] focus:ring-2 focus:ring-[#6366f1]/15";
const smallButton = "rounded px-1.5 py-0.5 text-[12px] text-[#71717a] hover:bg-[#eceff2]";

/** Why a version was taken automatically; automatic and named versions have no label, or have a name. */
const TYPE_LABEL = {
  restore: "historyBeforeRestore",
  reset: "historyBeforeStartOver",
  delete: "historyBeforeDelete",
} as const;

/** "Today 14:05", "Yesterday 18:40", older ones "12 Dec 2026 09:30". */
export function versionTime(time: number, lang: Lang, now = new Date()): string {
  const locale = lang === "tr" ? "tr-TR" : "en-GB";
  const t = new Date(time);
  const hours = t.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((day(now) - day(t)) / 86400000);
  if (diff === 0) return ui(lang, "historyToday", { time: hours });
  if (diff === 1) return ui(lang, "historyYesterday", { time: hours });
  return t.toLocaleString(locale, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function HistoryPanel({
  lang,
  versions,
  onSave,
  onRestore,
  onDelete,
  onClose,
}: {
  lang: Lang;
  versions: VersionSummary[];
  onSave: (name: string) => void;
  onRestore: (time: number) => void;
  onDelete: (time: number) => void;
  onClose: () => void;
}) {
  const [name, setAd] = useState("");

  return (
    <aside className="kiln-panel flex h-full w-full flex-col overflow-y-auto bg-white">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-[#ececee] bg-white/95 px-5 py-3.5 backdrop-blur">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#18181b]">{ui(lang, "historyTitle")}</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-2.5 py-1 text-[12px] font-medium text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#18181b]"
        >
          {ui(lang, "close")}
        </button>
      </header>

      <form
        className={`${section} flex flex-col gap-2`}
        onSubmit={(e) => {
          e.preventDefault();
          onSave(name);
          setAd("");
        }}
      >
        <p className={hint}>{ui(lang, "historyIntro")}</p>
        <label className="flex flex-col gap-1">
          <span className="text-[12px] text-[#18181b]">{ui(lang, "historyName")}</span>
          <input className={control} value={name} maxLength={60} onChange={(e) => setAd(e.currentTarget.value)} />
        </label>
        <button type="submit" className={primaryButtonClass}>
          {ui(lang, "historySave")}
        </button>
      </form>

      {versions.length ? (
        <ol className="flex flex-col">
          {versions.map((s) => {
            const time = versionTime(s.time, lang);
            const label = s.name ?? (s.kind in TYPE_LABEL ? ui(lang, TYPE_LABEL[s.kind as keyof typeof TYPE_LABEL]) : null);
            return (
              <li key={s.time} className={`${section} flex flex-col gap-1`}>
                <span className="text-[13px] font-medium text-[#18181b]">{time}</span>
                {label ? <span className="text-[12px] text-[#18181b]">{label}</span> : null}
                <span className={hint}>
                  {s.title ? `${s.title} · ` : ""}
                  {ui(lang, "historySummary", { pages: s.page, blocks: s.block })}
                </span>
                <span className="mt-1 flex items-center justify-between">
                  <button type="button" className={buttonClass} onClick={() => onRestore(s.time)}>
                    {ui(lang, "historyRestore")}
                  </button>
                  <button type="button" className={smallButton} onClick={() => onDelete(s.time)}>
                    {ui(lang, "historyDelete")}
                  </button>
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className={`${section} ${hint}`}>{ui(lang, "historyEmpty")}</p>
      )}
    </aside>
  );
}

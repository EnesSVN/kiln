import { type Lang, ui } from "@/lib/i18n";

/*
  There was no "writing" state: the save is synchronous (localStorage), the
  state goes back to "clean" in the same frame and the indicator never drew
  it.
  */
export type SaveStatus = "clean" | "dirty" | "error";

/**
 * Save indicator.
 *
 * In a product that writes to localStorage this is what the user wonders
 * about most: the 500 ms debounce used to run completely silently, with no
 * sign at all of whether the work was stored.
 */
export function SaveIndicator({
  status,
  lastSaved,
  lang,
}: {
  status: SaveStatus;
  lastSaved: string | null;
  lang: Lang;
}) {
  const dot = status === "error" ? "#d92d20" : status === "clean" ? "#12b76a" : "#f79009";
  const text =
    status === "error"
      ? ui(lang, "saveFailed")
      : status === "dirty"
        ? ui(lang, "saveDirty")
        : lastSaved
          ? ui(lang, "saveSavedAt", { time: lastSaved })
          : ui(lang, "saveIdle");

  return (
    <span
      className={`flex min-w-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 text-[12px] ${
        status === "error" ? "bg-[#fef3f2] font-medium text-[#b42318]" : "text-[#71717a]"
      }`}
      role="status"
      aria-live="polite"
      title={text}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: dot }} />
      <span className="sr-only lg:not-sr-only lg:truncate">{text}</span>
    </span>
  );
}

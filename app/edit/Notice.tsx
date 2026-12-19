import { type Lang, ui } from "@/lib/i18n";
import { InfoIcon, CloseIcon, WarningIcon } from "./icons";

/**
 * The editor's notice. Instead of alert().
 *
 * It used to be a full-width strip above the top bar: two strips and the
 * bar took ~240 px off the top of the screen and pushed the editor down.
 * Now it is a card floating at the bottom right; it does not push the
 * layout. The page stacks them (page.tsx).
 *
 * error   red: something could not be done (save, download, import)
 * warn    amber: something on the page to check (dead link, h1)
 * info    neutral: information; closes by itself after a few seconds
 */
export type NoticeKind = "error" | "warn" | "info";

const COLOR: Record<NoticeKind, { box: string; icon: string }> = {
  error: { box: "border-[#fecdca] bg-[#fffbfa]", icon: "text-[#d92d20]" },
  warn: { box: "border-[#fedf89] bg-[#fffcf5]", icon: "text-[#dc6803]" },
  info: { box: "border-[#e4e4e7] bg-white", icon: "text-[#4f46e5]" },
};

export function Notice({
  kind,
  title,
  detail,
  lang,
  action,
  actions = [],
  onClose,
}: {
  kind: NoticeKind;
  title: string;
  detail?: string;
  lang: Lang;
  /** The single action that can be run from inside the notice — e.g. download the broken record. */
  action?: { label: string; onClick: () => void };
  /** Secondary actions that come after `action`. */
  actions?: { label: string; onClick: () => void }[];
  onClose: () => void;
}) {
  const r = COLOR[kind];
  const allActions = [...(action ? [action] : []), ...actions];

  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={`kiln-notice pointer-events-auto flex w-full items-start gap-3 rounded-xl border p-3.5 text-[13px] text-[#18181b] shadow-[0_10px_30px_-10px_rgba(24,24,27,0.3)] ${r.box}`}
    >
      <span className={`mt-0.5 shrink-0 ${r.icon}`}>
        {kind === "info" ? <InfoIcon size={18} /> : <WarningIcon size={18} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-snug">{title}</p>
        {detail ? (
          <p className="mt-1 max-h-[7.5em] overflow-y-auto break-words text-[12px] leading-relaxed text-[#52525b]">
            {detail}
          </p>
        ) : null}
        {allActions.length ? (
          <div className="mt-2.5 flex flex-wrap gap-2">
            {allActions.map((a) => (
              <button
                key={a.label}
                type="button"
                onClick={a.onClick}
                className="rounded-lg border border-[#e4e4e7] bg-white px-2.5 py-1 text-[12px] font-medium text-[#18181b] hover:bg-[#f4f4f5]"
              >
                {a.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={ui(lang, "close")}
        title={ui(lang, "close")}
        className="-m-1 shrink-0 rounded-md p-1 text-[#a1a1aa] hover:bg-black/5 hover:text-[#52525b]"
      >
        <CloseIcon size={16} />
      </button>
    </div>
  );
}

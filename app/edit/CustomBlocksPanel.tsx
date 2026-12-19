import { useEffect, useRef, useState } from "react";
import { blocks } from "@/blocks";
import { type Lang, type UIKey, ui } from "@/lib/i18n";
import { type CustomIssue, compileCustomBlock } from "@/lib/custom-block";
import { CUSTOM_LIMIT, customBlockUsage } from "@/lib/custom-block-core.mjs";
import type { Site } from "@/lib/types";

/**
 * Custom blocks panel: list, write, open from a .tsx file, save, delete.
 *
 * Before saving, the source is compiled and run in the browser
 * (lib/custom-block.ts). If there is an error, the block is not saved and
 * the error is shown with its line; warnings (hard-coded colour, image
 * without alt…) do not stop the save.
 *
 * Belongs to the studio, does NOT go into the export.
 */

const section = "border-b border-[#ececee] px-5 py-5";
const smallButton =
  "rounded border border-[#e4e4e7] bg-white px-2 py-1 text-[12px] text-[#18181b] hover:border-[#181818]";

/** Starting code for a new block. A small working example that follows Kiln's rules. */
export function starterCode(lang: Lang): string {
  const tr = lang === "tr";
  return `import { Reveal } from "@/lib/Reveal";
import { container, heading } from "@/lib/styles";
import type { Animation, Image } from "@/lib/types";

export const label = "${tr ? "Duyuru kutusu" : "Notice box"}";

export const fields = {
  title: { type: "text", label: "${tr ? "Başlık" : "Title"}" },
  body: { type: "textarea", label: "${tr ? "Metin" : "Text"}" },
  image: { type: "image", label: "${tr ? "Görsel" : "Image"}" },
};

export const defaultProps = {
  title: "${tr ? "Yeni bir şey var" : "Something new"}",
  body: "${tr ? "Bu blok senin kodun. Sağ taraftaki alanlardan düzenlenebiliyor." : "This block is your own code. Edit it from the fields on the right."}",
  image: { src: "", alt: "" },
};

export default function ${tr ? "DuyuruKutusu" : "NoticeBox"}({
  title,
  body,
  image,
  animation,
}: {
  title: string;
  body: string;
  image?: Image;
  animation?: Animation;
}) {
  return (
    <section className="bg-[var(--c-bg)] p-[var(--pad-section)] text-[var(--c-fg)]">
      <Reveal anim={animation} className={container}>
        <div className="rounded-[var(--radius)] border border-[var(--c-border)] p-8">
          <h2 className={heading}>{title}</h2>
          <p className="mt-3 text-[var(--c-muted)]">{body}</p>
          {image?.src ? (
            <img src={image.src} alt={image.alt} loading="lazy" className="mt-6 w-full rounded-[var(--radius)]" />
          ) : null}
        </div>
      </Reveal>
    </section>
  );
}
`;
}

function IssueList({ title, issues, tone, lang }: { title: string; issues: CustomIssue[]; tone: "error" | "warnings"; lang: Lang }) {
  if (!issues.length) return null;
  const color = tone === "error" ? "bg-[#fbeaea] text-[#a12a2a]" : "bg-[#fdf3e7] text-[#7a4a12]";
  return (
    <div className={`mt-3 rounded px-3 py-2 text-[12px] leading-snug ${color}`} role={tone === "error" ? "alert" : "status"}>
      <p className="font-semibold">{title}</p>
      <ul className="mt-1 list-disc pl-4">
        {issues.map((s, i) => (
          <li key={i}>
            {s.line ? `${ui(lang, "customLine", { line: s.line })}: ` : ""}
            {ui(lang, `custom_${s.code}` as UIKey, { detail: s.detail ?? "" })}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CustomBlocksPanel({
  lang,
  site,
  onSave,
  onDelete,
  onClose,
}: {
  lang: Lang;
  site: Site;
  onSave: (source: string, oldName?: string) => void;
  onDelete: (name: string) => void;
  onClose: () => void;
}) {
  const list = site.custom ?? [];
  // null: the list view; "": a new block; anything else: the name of the block being edited.
  const [selected, setSelected] = useState<string | null>(null);
  const [sourceText, setSourceText] = useState("");
  // After Esc, Tab leaves the code field (below).
  const leavingTab = useRef(false);
  const [errors, setErrors] = useState<CustomIssue[]>([]);
  const [warnings, setWarnings] = useState<CustomIssue[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const open = (name: string | null, text: string) => {
    setSelected(name);
    setSourceText(text);
    setErrors([]);
    setWarnings([]);
    setMessage(null);
  };

  // When an existing block is opened, show its problems right away: a block
  // that failed to compile sits as a placeholder on the canvas, and the user
  // should see why here.
  useEffect(() => {
    if (!selected) return;
    const record = (site.custom ?? []).find((b) => b.name === selected);
    if (!record) return;
    let cancelled = false;
    void compileCustomBlock(record.source, Object.keys(blocks)).then((r) => {
      if (cancelled) return;
      setErrors(r.ok ? [] : r.errors);
      setWarnings(r.warnings);
    });
    return () => {
      cancelled = true;
    };
    // Only when the block changes; we don't compile on every key while typing.
  }, [selected, site.custom]);

  const save = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const result = await compileCustomBlock(sourceText, Object.keys(blocks));
      const extra: CustomIssue[] = [];
      const name = result.ok ? result.block.name : result.name;
      const oldName = selected || undefined;
      if (name && name !== oldName && list.some((b) => b.name === name)) extra.push({ code: "nameTaken", detail: name });
      if (!oldName && list.length >= CUSTOM_LIMIT.count) extra.push({ code: "tooMany", detail: String(CUSTOM_LIMIT.count) });
      const allErrors = [...(result.ok ? [] : result.errors), ...extra];
      setErrors(allErrors);
      setWarnings(result.warnings);
      if (allErrors.length || !result.ok) return;
      onSave(sourceText, oldName);
      setSelected(result.block.name);
      setMessage(ui(lang, "customSaved", { name: result.block.name }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside
      aria-label={ui(lang, "customBlocks")}
      className="kiln-panel flex h-full w-full flex-col overflow-y-auto bg-white"
    >
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-[#ececee] bg-white/95 px-5 py-3.5 backdrop-blur">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#18181b]">{ui(lang, "customBlocks")}</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-2.5 py-1 text-[12px] font-medium text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#18181b]"
        >
          {ui(lang, "close")}
        </button>
      </header>

      <div className={section}>
        <p className="text-[12px] leading-relaxed text-[#5c6672]">{ui(lang, "customPanelIntro")}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={smallButton} onClick={() => open("", starterCode(lang))}>
            {ui(lang, "customNew")}
          </button>
          <button type="button" className={smallButton} onClick={() => fileRef.current?.click()}>
            {ui(lang, "customOpenFile")}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".tsx,.jsx,.ts,.js,text/plain"
            className="hidden"
            aria-label={ui(lang, "customOpenFile")}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) open("", await file.text());
            }}
          />
        </div>

        {list.length ? (
          <ul className="mt-4 flex flex-col gap-1">
            {list.map((b) => {
              const usage = customBlockUsage(site, b.name) as number;
              return (
                <li
                  key={b.name}
                  className={`flex items-center gap-2 rounded px-2 py-1.5 text-[13px] ${
                    selected === b.name ? "bg-[#eceff2]" : ""
                  }`}
                >
                  <button
                    type="button"
                    className="min-w-0 flex-1 truncate text-left font-mono text-[#18181b] hover:underline"
                    onClick={() => open(b.name, b.source)}
                  >
                    {b.name}
                  </button>
                  <span className="text-[11px] text-[#8b949e]">
                    {usage ? ui(lang, "customUsed", { count: usage }) : ui(lang, "customUnused")}
                  </span>
                  <button
                    type="button"
                    className="rounded px-1.5 py-0.5 text-[12px] text-[#a12a2a] hover:bg-[#fbeaea]"
                    onClick={() => {
                      if (!window.confirm(ui(lang, "customDeleteConfirm", { name: b.name, count: usage }))) return;
                      onDelete(b.name);
                      if (selected === b.name) open(null, "");
                    }}
                  >
                    {ui(lang, "customDelete")}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-4 text-[12px] text-[#8b949e]">{ui(lang, "customEmpty")}</p>
        )}
      </div>

      {selected !== null ? (
        <div className={section}>
          <textarea
            aria-label={selected || ui(lang, "customNew")}
            aria-describedby="ozel-kod-sekme"
            value={sourceText}
            spellCheck={false}
            onChange={(e) => {
              setSourceText(e.target.value);
              setMessage(null);
            }}
            onKeyDown={(e) => {
              /*
                Tab adds indentation; but someone navigating with the keyboard could
                not get out once they entered the field (a focus trap). Shift+Tab
                always, and Tab right after Esc, move focus to the next element.
              */
              if (e.key === "Escape") {
                leavingTab.current = true;
                return;
              }
              const leave = leavingTab.current;
              leavingTab.current = false;
              if (e.key !== "Tab" || e.shiftKey || leave) return;
              e.preventDefault();
              const t = e.currentTarget;
              const { selectionStart: a, selectionEnd: b } = t;
              const updated = `${sourceText.slice(0, a)}  ${sourceText.slice(b)}`;
              setSourceText(updated);
              requestAnimationFrame(() => t.setSelectionRange(a + 2, a + 2));
            }}
            className="h-[420px] w-full resize-y rounded border border-[#e4e4e7] bg-white p-2 font-mono text-[12px] leading-[1.5] text-[#18181b] outline-none focus:border-[#6366f1] focus:ring-2 focus:ring-[#6366f1]/15"
          />
          <p id="ozel-kod-sekme" className="mt-1 text-[11px] text-[#8b949e]">
            {ui(lang, "customTabHint")}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              disabled={busy || !sourceText.trim()}
              onClick={() => void save()}
              className="rounded bg-[#181818] px-3 py-1.5 text-[12px] font-medium text-white disabled:opacity-50"
            >
              {ui(lang, "customSave")}
            </button>
            {message ? (
              <span role="status" className="text-[12px] text-[#1f6f43]">
                {message}
              </span>
            ) : null}
          </div>
          <IssueList title={ui(lang, "customErrorsTitle")} issues={errors} tone="error" lang={lang} />
          <IssueList title={ui(lang, "customWarningsTitle")} issues={warnings} tone="warnings" lang={lang} />
          <p className="mt-3 text-[11px] leading-snug text-[#8b949e]">{ui(lang, "customHelp")}</p>
        </div>
      ) : null}
    </aside>
  );
}

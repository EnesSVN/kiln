export type ParagraphProps = {
  text: string;
  /** Muted text reads as secondary; normal text as the main content. */
  tone?: "normal" | "muted";
};

/** Text — a paragraph; line breaks are kept. For inside a column. */
export function Paragraph({ text, tone = "normal" }: ParagraphProps) {
  if (!text) return null;
  return (
    <p
      className={`whitespace-pre-line max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] ${
        tone === "muted" ? "text-[color:var(--c-muted)]" : "text-[color:var(--c-fg)]"
      }`}
    >
      {text}
    </p>
  );
}

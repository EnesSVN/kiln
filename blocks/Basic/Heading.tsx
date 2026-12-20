import { heading } from "@/lib/styles";

export type HeadingProps = {
  text: string;
  /** h2 for a section title, h3 for a smaller one. h2 if not set. */
  level?: "h2" | "h3";
};

/** Heading — a single heading, for inside a column. */
export function Heading({ text, level = "h2" }: HeadingProps) {
  if (!text) return null;
  const Tag = level === "h3" ? "h3" : "h2";
  return (
    <Tag className={`${heading} text-balance ${Tag === "h3" ? "text-[length:var(--fs-h3)]" : "text-[length:var(--fs-h2)]"}`}>
      {text}
    </Tag>
  );
}

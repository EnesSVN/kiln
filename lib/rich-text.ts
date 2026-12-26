/**
 * Post text — paragraphs, headings, lists and quotes from plain writing.
 *
 * Why not a full Markdown library? A post is typed into a box in the
 * panel and needs only a few marks: a blank line for a new paragraph,
 * "## " for a subheading, "- " for an item, "1. " for a numbered item,
 * "> " for a quote, **bold**, *italic* and [a link](address). A new
 * package for that would also add a dependency to this repo.
 *
 * It DOES NOT PRODUCE HTML: the result is a tree that the block turns into
 * React elements. A "<script>" in the text shows as characters on screen
 * and never enters the page.
 */

export type Inline =
  | { type: "text"; text: string }
  | { type: "strong"; children: Inline[] }
  | { type: "em"; children: Inline[] }
  | { type: "link"; href: string; children: Inline[] };

export type RichBlock =
  | { type: "p"; children: Inline[] }
  | { type: "h2"; children: Inline[] }
  | { type: "h3"; children: Inline[] }
  | { type: "ul"; items: Inline[][] }
  /** start: the first item's number; if it is not 1, <ol start> keeps it. */
  | { type: "ol"; items: Inline[][]; start?: number }
  | { type: "quote"; children: Inline[] };

const BULLET = /^[-*]\s+/;
const ORDERED = /^(\d{1,9})[.)]\s+/;

/**
 * A line that starts with an ordinal ("19th century", "3rd floor" are
 * written "19." and "3." in Turkish) is common text; turning each one into
 * a list produced a list starting at 1 and changed the meaning. A line
 * counts as a numbered item only when it is inside a running numbered list,
 * when its number is 1, or when the line right below it is a numbered item
 * too. In the middle of a paragraph, only a list starting at 1 breaks the
 * paragraph. A list that does not start at 1 keeps its number.
 */
function isOrdered(lines: string[], i: number, inList: boolean, inParagraph: boolean): boolean {
  const m = ORDERED.exec(lines[i]);
  if (!m) return false;
  if (inList) return true;
  const n = Number(m[1]);
  if (inParagraph) return n === 1;
  if (n === 1) return true;
  return ORDERED.test(lines[i + 1]?.trim() ?? "");
}

/** Splits the text into blocks. Empty text gives an empty list. */
export function parseRichText(text: string): RichBlock[] {
  const blocks: RichBlock[] = [];
  let paragraphClass: string[] = [];
  // "as": stops TS from narrowing to null a variable that the closure (bosalt) assigns.
  let list = null as { type: "ul" | "ol"; items: string[]; start: number } | null;
  let quote: string[] = [];

  const flush = () => {
    if (paragraphClass.length) blocks.push({ type: "p", children: parseInline(paragraphClass.join(" ")) });
    if (list?.type === "ol" && list.start !== 1) {
      blocks.push({ type: "ol", items: list.items.map(parseInline), start: list.start });
    } else if (list) blocks.push({ type: list.type, items: list.items.map(parseInline) });
    if (quote.length) blocks.push({ type: "quote", children: parseInline(quote.join(" ")) });
    paragraphClass = [];
    list = null;
    quote = [];
  };

  const lines = String(text ?? "").replace(/\r\n?/g, "\n").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) {
      flush();
      continue;
    }
    const title = /^(#{2,3})\s+(.*)$/.exec(line);
    if (title) {
      flush();
      blocks.push({ type: title[1].length === 2 ? "h2" : "h3", children: parseInline(title[2]) });
      continue;
    }
    const kind: "ul" | "ol" | null = BULLET.test(line)
      ? "ul"
      : isOrdered(lines, i, list?.type === "ol", paragraphClass.length > 0)
        ? "ol"
        : null;
    if (kind) {
      if (!list || list.type !== kind) {
        flush();
        list = { type: kind, items: [], start: kind === "ol" ? Number(ORDERED.exec(line)![1]) : 1 };
      }
      list.items.push(line.replace(kind === "ul" ? BULLET : ORDERED, ""));
      continue;
    }
    if (line.startsWith(">")) {
      if (!quote.length) flush();
      quote.push(line.replace(/^>\s?/, ""));
      continue;
    }
    // A plain line right under a list or quote does not belong to it.
    if (list || quote.length) flush();
    paragraphClass.push(line);
  }
  flush();
  return blocks;
}

/**
 * Is the link address safe? Schemes like javascript: and data: can run
 * code when clicked; only web, email, phone and on-site addresses pass.
 */
export function safeHref(href: string): string | null {
  const h = href.trim();
  // Browsers read "\" as "/" and drop tabs and line breaks:
  // "/\evil.com" or "/<tab>/evil.com" goes to another site.
  if (/[\\\u0000-\u001f\u007f]/.test(h)) return null;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(h)) return h;
  if (h.startsWith("/") && !h.startsWith("//")) return h;
  if (h.startsWith("#")) return h;
  return null;
}

// The "y" flag: the pattern matches only at lastIndex; slicing and copying
// the text at every step made long posts take quadratic time.
const BOLD = /\*\*(.+?)\*\*(?!\*)/y;
const ITALIC = /\*(?!\s)(.+?)(?<!\s)\*/y;
// An address may hold one level of parentheses: "https://en.wikipedia.org/wiki/Mercury_(planet)".
const LINK = /\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/y;
const MARKUP_CHARS = /[*[]/g;

/** **bold**, *italic* and [text](address). Bold and italic can nest. */
export function parseInline(text: string): Inline[] {
  const result: Inline[] = [];
  let plain = "";
  const write = () => {
    if (plain) result.push({ type: "text", text: plain });
    plain = "";
  };
  const attempt = (pattern: RegExp, i: number) => {
    pattern.lastIndex = i;
    return pattern.exec(text);
  };

  let i = 0;
  while (i < text.length) {
    // (?!\*): in "**bold *italic***" the star that closes the italic must not go to the bold.
    const bold = attempt(BOLD, i);
    if (bold) {
      write();
      result.push({ type: "strong", children: parseInline(bold[1]) });
      i += bold[0].length;
      continue;
    }
    const italic = attempt(ITALIC, i);
    if (italic) {
      write();
      result.push({ type: "em", children: parseInline(italic[1]) });
      i += italic[0].length;
      continue;
    }
    const link = attempt(LINK, i);
    if (link) {
      const href = safeHref(link[2]);
      write();
      // Unsafe address: the text stays, the link goes.
      result.push(
        href
          ? { type: "link", href, children: parseInline(link[1]) }
          : { type: "text", text: link[1] },
      );
      i += link[0].length;
      continue;
    }
    // Take the plain characters in one go: jump to the next "*" or "[".
    MARKUP_CHARS.lastIndex = i + 1;
    const nextValue = MARKUP_CHARS.exec(text);
    const last = nextValue ? nextValue.index : text.length;
    plain += text.slice(i, last);
    i = last;
  }
  write();
  return result;
}

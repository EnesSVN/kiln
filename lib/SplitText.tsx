import type { Animation } from "./types";

/**
 * Splits text into word/character pieces and gives each an increasing delay.
 *
 * Runs on the SERVER — NO "use client", no hooks. The splitting happens
 * inside the SSR HTML; no extra JS goes to the browser. The visibility
 * trigger is the inline script in the layout: once <Reveal> becomes visible, the
 * `[data-visible] [data-anim]` rule reveals the pieces inside it too.
 *
 * ACCESSIBILITY / SEO: the pieces are plain <span>s with no ARIA.
 *
 * Two wrong approaches were tried: (1) aria-label on the wrapper — ARIA
 * forbids it on a plain span; (2) an sr-only copy + aria-hidden pieces —
 * the text appeared twice in the DOM and h1.textContent doubled the heading.
 *
 * Now the pieces join back into exactly the original text: spaces sit
 * OUTSIDE the spans as separate text nodes, so screen readers and search
 * engines read it without breaks. No extra accessibility attributes are
 * needed because nothing is hidden or repeated.
 */
/**
 * Splits text into the letters the reader sees. Splitting by code point
 * ([...text]) broke emoji sequences such as "👨‍👩‍👧" and accents written
 * separately (e + ◌́): half letters in separate spans looked broken, and
 * screen readers could read them one by one.
 */
function graphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    return Array.from(segmenter.segment(text), (p) => p.segment);
  }
  return [...text];
}

export function SplitText({
  text,
  anim,
}: {
  /**
   * Always a string on the published site. In the editor, with inline
   * editing on, this prop is replaced by an editable element — in that case
   * nothing is split and the element is rendered as is.
   */
  text: React.ReactNode;
  anim?: Animation;
}) {
  const split = anim?.splitBy ?? "none";

  // Without splitting, do not produce even one extra DOM node.
  if (!anim || anim.type === "none" || split === "none" || typeof text !== "string") {
    return <>{text}</>;
  }

  // Spaces stay as separate text nodes: a space inside an inline-block
  // span would collapse and the words would run together.
  const chunks = text.split(/(\s+)/).filter((c) => c !== "");

  const nodes: React.ReactNode[] = [];
  let step = 0;

  const piece = (content: string, key: string) => {
    const delay = anim.delay + step * anim.stagger;
    step += 1;
    return (
      <span
        key={key}
        data-anim={anim.type}
        data-trigger={anim.trigger}
        data-split=""
        style={
          {
            "--d": `${anim.duration}ms`,
            "--delay": `${delay}ms`,
          } as React.CSSProperties
        }
      >
        {content}
      </span>
    );
  };

  chunks.forEach((chunk, i) => {
    if (/^\s+$/.test(chunk)) {
      nodes.push(chunk);
      return;
    }
    if (split === "word") {
      nodes.push(piece(chunk, `w${i}`));
      return;
    }
    // The letters sit inside a word wrapper so the line does not break in the
    // middle of a word (a line can break between adjacent inline-blocks).
    nodes.push(
      <span key={`k${i}`} style={{ whiteSpace: "nowrap" }}>
        {graphemes(chunk).map((char, j) => piece(char, `c${i}-${j}`))}
      </span>,
    );
  });

  return <>{nodes}</>;
}

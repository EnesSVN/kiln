import { resp } from "@/lib/responsive";
import { SlotContent } from "@/lib/node-list";
import { Reveal } from "@/lib/Reveal";
import { container } from "@/lib/styles";
import type { Animation, Responsive } from "@/lib/types";

export type ColumnsProps = {
  /**
   * Section id — the HTML id attribute. In-page anchor links (#services)
   * point here. If empty, the attribute is not rendered at all.
   */
  anchorId?: string;
  /** How many columns sit side by side from md up. On a phone they stack. */
  count?: 2 | 3 | 4;
  /** How the columns line up vertically when their heights differ. */
  align?: "start" | "center" | "end";
  /** The blocks in each column (saved child blocks; a drop zone in the editor). */
  col1?: unknown;
  col2?: unknown;
  col3?: unknown;
  col4?: unknown;
  /** If omitted, it comes from the theme's density setting. */
  padding?: Responsive<number>;
  animation?: Animation;
  /** The site's language, passed in by Render. Passed on to the blocks inside. */
  lang?: string;
};

// Tailwind classes must be plain strings — they cannot be built from a template.
const GRID: Record<number, string> = {
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
  4: "md:grid-cols-2 lg:grid-cols-4",
};
const ALIGN: Record<string, string> = {
  start: "items-start",
  center: "items-center",
  end: "items-end",
};

/**
 * Columns — a section whose columns hold other blocks: headings, text,
 * images and buttons, in any order. Each column is a plain stack; the
 * blocks inside bring their own spacing.
 */
export function Columns({
  anchorId,
  count = 2,
  align = "start",
  col1,
  col2,
  col3,
  col4,
  padding,
  animation,
  lang,
}: ColumnsProps) {
  const columns = [col1, col2, col3, col4].slice(0, GRID[count] ? count : 2);
  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal
        anim={animation}
        className={`${container} grid gap-[var(--space-lg)] ${GRID[count] ?? GRID[2]} ${ALIGN[align] ?? ALIGN.start}`}
      >
        {columns.map((value, i) => (
          <SlotContent key={i} value={value} lang={lang} className="flex min-w-0 flex-col gap-[var(--space)]" />
        ))}
      </Reveal>
    </section>
  );
}

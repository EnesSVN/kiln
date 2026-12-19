# Writing a block

A block is one React file plus one field definition. This guide builds a
small `Quote` block (a single large quotation) from start to finish. It
takes about ten minutes, and every block in `blocks/` was written the same
way.

Read [ARCHITECTURE.md](ARCHITECTURE.md) first if you want the why; this
page is the how.

## The rules

These are checked by review and, where possible, by `npm run
verify:export`. A block that breaks one of them will not be merged.

1. **No editor imports.** Files in `blocks/` import nothing from
   `@puckeditor/core` or `puck/`. They are copied into the user's repo.
2. **No fixed colors.** Use the theme variables only: `var(--c-bg)`,
   `var(--c-fg)`, `var(--c-muted)`, `var(--c-primary)`,
   `var(--c-primary-fg)`, `var(--c-border)`, `var(--c-surface)`.
3. **No fixed section padding.** Take an optional `padding` prop. If it is
   set, use `resp(padding, "p")`; if not, use the theme's
   `p-[var(--pad-section)]` (or `p-[var(--pad-band)]` for thin bands).
4. **Every block takes `animation`** and wraps its content in `<Reveal>`.
5. **No animation library.** Motion is CSS plus `Reveal` / `SplitText`.
6. **Server components only.** `"use client"` is allowed in the Carousel.
   The mobile menu and the animations run on a small inline script, not a
   client component. Anything else needs a discussion in an issue first.
7. **Images need `alt` and `loading="lazy"`.** Use `lib/Media.tsx`, which
   does both and renders a placeholder when the image is empty. The one
   exception is an image at the very top of the page (a hero, the
   Carousel's first slide, a post's cover): pass `eager` so the largest image on the page
   is not held back. `Media` also applies the image's focal point
   (`image.focus`) as `object-position`, so a block that trims its image
   with `object-cover` keeps the chosen part in view.
8. **No new npm package** without asking in an issue first.
9. **Google fonts** always use `subsets: ["latin", "latin-ext"]` (Turkish
   letters such as ğ, ş and ı are in `latin-ext`).

Visual decisions (no borders on cards, no shadows, generous headings,
muted body text, 1200px content width) are in [DESIGN.md](DESIGN.md).
Reuse the class strings in `lib/styles.ts` instead of inventing sizes.

## 1. The component

`blocks/Quote/Quote.tsx`:

```tsx
import { resp } from "@/lib/responsive";
import { Reveal } from "@/lib/Reveal";
import { container, heading } from "@/lib/styles";
import type { Animation, Responsive } from "@/lib/types";

export type QuoteProps = {
  /** Sayfa içi bağlantılar (#alinti) için bölüm kimliği. Boşsa basılmaz. */
  anchorId?: string;
  quote: string;
  author?: string;
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
};

/** Ortada tek büyük alıntı. */
export function Quote({ anchorId, quote, author, padding, animation }: QuoteProps) {
  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className={`${container} flex flex-col items-center gap-[var(--space)] text-center`}>
        {quote ? (
          <blockquote className={`${heading} max-w-[30ch] text-[length:var(--fs-h2)] text-balance`}>
            {quote}
          </blockquote>
        ) : null}
        {author ? (
          <p className="text-[length:var(--fs-body)] text-[color:var(--c-muted)]">{author}</p>
        ) : null}
      </Reveal>
    </section>
  );
}
```

Things to copy from this example:

- **Empty means absent.** If the user clears a field, render nothing, not
  an empty tag. Links with an empty `href` are not rendered at all.
- **`resp()` calls must be literal:** `resp(propName, "prefix")`. The
  bundler parses them to learn which spacing classes a page can produce,
  and it stops with an error when it meets a call it cannot read.
- **Tailwind classes are complete strings.** Build a lookup table
  (`{ 2: "md:grid-cols-2", 3: "lg:grid-cols-3" }`) instead of
  `` `md:grid-cols-${n}` ``; Tailwind never sees template strings.
- **Fixed text the visitor hears** (aria labels, "Previous slide") comes
  from `bt(lang, key)` in `lib/block-text.ts`, never a literal string.
  Add the key in both English and Turkish there. Blocks receive `lang` as a
  prop; add `lang?: string` to the props type when you need it.
- **Lists** can stagger their items with `staggerProps(animation, i)` from
  `lib/anim.ts`.
- **Comments are written in Turkish** in shipped files (the example above
  follows that), and each one needs an English entry in
  `scripts/comments.en.txt` (see step 5). If you do not write Turkish,
  write the comment in English in both places and say so in the pull
  request; a maintainer will translate it.

## 2. The field definition

`puck/quote.config.ts`:

```ts
import type { ComponentConfig } from "@puckeditor/core";
import { Quote, type QuoteProps } from "@/blocks/Quote/Quote";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/** Field definitions only. The component lives in blocks/. Never shipped. */
export const quoteConfig: ComponentConfig<QuoteProps> = {
  label: "Alıntı bandı",
  fields: {
    quote: { type: "textarea", label: "Alıntı" },
    author: { type: "text", label: "Kimden" },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    quote: "Good design is as little design as possible.",
    author: "Name, role",
    animation: { ...DEFAULT_ANIMATION, type: "fade" },
  },
  render: Quote,
};
```

- **Labels are Turkish** and are translated for the English UI through the
  `ETIKET` table in `lib/i18n.ts`. Add every new label there:
  `"Alıntı bandı": "Quote band"`, `Kimden: "From"`. Labels that already
  exist (`Bölüm kimliği`, `İç boşluk`, `Animasyon`) need nothing.
- **`defaultProps` are English content**, not UI text. They are what a new
  block shows when it is dropped on the page.
- Image fields use `ImageField` from `puck/fields/ImageField.tsx`; links use
  an object field with `label` and `href` (the editor swaps `href` for a
  link field on its own, which suggests the site's pages and sections).
  Keep links in `{ label, href }` objects: renaming or deleting a page
  updates the links it can find in that shape.

## 3. Register it

- `blocks/index.ts`: import the component, add it to the named exports,
  the type exports and the `blocks` registry. The key is the `type` stored
  in the site JSON, so pick it once and never rename it.
- `puck/config.tsx`: add `Quote: quoteConfig` to the map in
  `createPuckConfig()` and put `"Quote"` in one of the `categories`.

## 4. Describe it

`lib/block-info.mjs` holds one sentence per block, in English and Turkish.
The editor shows it as the drawer tooltip and the export writes it into the
downloaded README's block list:

```js
Quote: {
  en: "One large quotation with its source, centered.",
  tr: "Ortada büyük bir alıntı ve kaynağı.",
},
```

## 5. Translations and checks

```bash
npm run i18n:check
```

It lists missing English labels and shipped comments that have no entry in
`scripts/comments.en.txt`. Entries are grouped under a `=== path` heading,
and each comment is a `--- tr` / `--- en` pair written exactly as in the
source, comment markers included:

```
=== blocks/Quote/Quote.tsx
--- tr
/** Ortada tek büyük alıntı. */
--- en
/** One large quotation, centered. */
```

## 6. Show it somewhere

Add the block to one of the demo sites in `data/demos/` or to
`data/landing.json`. Thumbnails, previews and the export test all take
their sample content from there, so a block that appears in no demo has no
thumbnail.

CI builds only the sites listed in `.github/workflows/ci.yml`. `npm test`
(tests/ci-coverage.test.mjs) checks that every block is in at least one Next
and one Astro build there, and names the block when it is not: add the
demo that uses it to the workflow, for both targets.

## 7. Thumbnail

```bash
npm run thumbs
```

Renders each block alone at `/thumb/<Block>` and saves a 320×200 WebP in
`public/thumbs/`. It uses the Chrome installed on your machine
(`CHROME_PATH=/path/to/chrome npm run thumbs` if it is somewhere else).
Never take the screenshot by hand.

Until the thumbnail exists the drawer shows a grey box with the block's
initials. It does not request the missing file: the list of thumbnails is
read from `public/thumbs/` when `scripts/bundle.mjs` runs.

## 8. Test the export

```bash
npm run typecheck
npm test
npm run verify:export data/demos/<the demo you used>.json
```

`verify:export` builds a real project from that site and fails on any
build warning, leaked studio code, missing alt text or client component.

## Pull request checklist

- [ ] The block renders with every optional field empty
- [ ] Screenshots at 375, 768 and 1280 px in the PR
- [ ] Labels in `ETIKET`, description in `lib/block-info.mjs`
- [ ] Used in a demo site; thumbnail generated
- [ ] `i18n:check`, `typecheck`, `test` and `verify:export` pass

# Roadmap

Kiln is a visual builder whose export is the point: you drag blocks, pick a
theme, download a Next.js repo, and from then on the code is yours. This
page says what is done, what is next and what Kiln will not become.

Nothing here has a date. Order matters more than speed, and feedback from
people who use the export can reorder anything below "Next".

## Who it is for

- **Freelancers and small agencies** who build sites for small businesses
  and do not want to start from zero every time, but do want each client to
  own a normal repo.
- **Small business owners** who keep the site the agency built up to date.
- **Developers** who are curious how far a builder can go without leaving
  its fingerprints on the output.

## Principles

These are the claims every change has to keep true. Each one is checked by
a test, not by a promise.

1. **The output is clean.** The downloaded repo contains no line that
   belongs to Kiln. Blocks and shared `lib/` files are copied byte for
   byte; `npm run verify:export` builds the export and fails on any warning.
2. **Responsive comes from the schema.** You write `{base, md, lg}`, never a
   media query, and values snap to a fixed spacing scale.
3. **Animation costs 0 KB.** Scroll reveals and text animations are CSS
   plus a tiny inline observer. No animation library, no client component.
4. **No backend in the studio.** No accounts, no database, no API routes.
   The studio runs in the browser; anything server-side lives only in the
   site you download.

## Done (v1)

- Schema (`zod`) with matching TypeScript types, `resp()` and the renderer
- Puck-based editor: drag and drop, click to add, inline text editing,
  block locking, several sites per browser, autosave with a status light
- Export: only the used blocks and packages, `content/page.json`,
  `app/tokens.css`, sitemap, robots, manifest, icons, social card, JSON-LD
- Theme tokens with four presets; CSS animation system with `Reveal` and
  `SplitText` as server components
- 15 blocks; image upload with 400/800/1600 WebP variants
- Editor UI in English and Turkish; downloaded README and comments follow
  the site's language
- Contact form that posts to a form service, CI on Node 22 and 24

## Next

Roughly in this order.

- **Live demo and a short demo GIF** in the README.
- **Round trip:** load a downloaded project's `content/page.json` (or the
  whole zip) back into the editor and keep editing.
- **Smaller editor modules:** split `app/edit/page.tsx` into hooks so the
  autosave, site switching and shortcuts can be read on their own.
- **Images in IndexedDB** instead of `localStorage`, so a few photos no
  longer fill the browser quota.
- **One source of truth** for the list of shared `lib/` files and for the
  spacing scale, plus a snapshot test of the exported file list.
- **More blocks:** pricing, team, logo strip, stats.
- **Lighthouse in CI:** measure the exported site, not only build it.
- **ESLint** for the studio and a `lint`/`typecheck` script in the export.
- **English identifiers and comments** in the source, step by step.

## Later

Bigger features that change the shape of the product. Each needs a design
discussion in an issue before any code.

- **Multiple pages** with routing. Most small-business sites have 3–5 pages.
- **Bring your own block:** register your own React component (following
  the rules in [docs/BLOCKS.md](docs/BLOCKS.md)) and use it in the editor.
- **AI first draft:** describe the business in a sentence and get a valid
  `site.json`. The model fills the schema; it does not write code.
- **Astro export:** a second target. The blocks are plain React, so the
  architecture is ready for it.
- **Shareable preview links** (this one needs a backend).
- **Content mode and designer mode:** let the client edit text without
  touching the layout.
- **Nested layouts / a column editor.**
- **Multilingual sites.**

## Not planned

- A hosted builder with accounts and a database
- A runtime or SDK that the exported site depends on
- A theme or template marketplace
- Custom JavaScript inside blocks

Have an idea? Open an issue with the "Feature request" template. Requests
that fit the principles above are added here.

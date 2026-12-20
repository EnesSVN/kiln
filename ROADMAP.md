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

## Done

### v1.0 (2026-08)

- Schema (`zod`) with matching TypeScript types, `resp()` and the renderer
- Puck-based editor: drag and drop, click to add, inline text editing,
  block locking, several sites per browser, autosave with a status light
- Export: only the used blocks and packages, `content/page.json`,
  `app/tokens.css`, sitemap, robots, manifest, icons, social card, JSON-LD
- Theme tokens with four presets; CSS animation system with `Reveal` and
  `SplitText` as server components
- 15 blocks; image upload with 400/800/1600 WebP variants
- Editor UI in English and Turkish
- `verify:export`, unit tests and the i18n check

### Since v1.0 (not released yet)

The details are under "Yayınlanmadı" in [CHANGELOG.md](CHANGELOG.md).

- 40 blocks: pricing, team, logo strip, stats, about, steps, hours and
  location, menu and price list, video, comparison table, announcement
  bar, before-and-after slider, countdown, booking, newsletter signup and
  WhatsApp button, each shown in a demo site
- Multiple pages: add, rename, reorder and delete pages; the menu, the
  announcement bar and the footer are shared; each page is its own route
  in the export. Single-page sites from before still open
- SEO per page: search title, description, share image and "hide from
  search engines"; a drawn share card for every page; sitemap without the
  hidden pages
- Blog: post pages with a date, a "Blog posts" list block, a post header
  and a post body with a little Markdown; `BlogPosting` JSON-LD and the
  post's cover as its share image; the architect demo has three posts
- Round trip: open a downloaded project's zip or its `content/site.json`
  (or `content/page.json` from older downloads) in the editor again,
  images included
- Uploaded images in IndexedDB; old records move over on their own
- Your own blocks: write a React component in the editor and download it
  as `blocks/Custom/<Name>.tsx`
- Astro output next to the Next.js one
- Downloaded README and comments follow the site's language
- Two-language sites: a second language, translated pages and a
  language switch block
- Blocks you can change freely: an Appearance group on every block
  (corners, text size, content width, alignment, background) with presets
  and a custom value; image side and shape on the image blocks; a logo
  image in the headers; a second hero button, testimonial photos and
  ratings, more footer columns, extra contact form fields and price list
  categories
- Nested content: a Columns block whose columns take heading, text, image
  and button blocks, saved as nested blocks and exported to Next.js and
  Astro
- English identifiers, file names and comments in the source; Turkish
  downloads get the comments translated
- Live demo at [kiln-brown.vercel.app](https://kiln-brown.vercel.app)
- Contact form that posts to a form service, CI on Node 22 and 24
- Editor page split into hooks; one source for the shipped `lib/` files
  and the spacing scale; snapshot test of the exported file list and
  Vitest editor tests

## Next

Roughly in this order.

- **A short demo GIF** of the editor in the README.
- **Lighthouse in CI:** measure the exported site, not only build it.
- **ESLint** for the studio and a `lint`/`typecheck` script in the export.

## Later

Bigger features that change the shape of the product. Each needs a design
discussion in an issue before any code.

- **AI first draft:** describe the business in a sentence and get a valid
  `site.json`. The model fills the schema; it does not write code.
- **Shareable preview links** (this one needs a backend).
- **Content mode and designer mode:** let the client edit text without
  touching the layout.
- **Columns inside more blocks:** drop zones in existing blocks (a hero,
  a card) as well as in the Columns block.
- **More than two languages** on one site.

## Not planned

- A hosted builder with accounts and a database
- A runtime or SDK that the exported site depends on
- A theme or template marketplace
- Client-side JavaScript inside your own blocks (`"use client"`)

Have an idea? Open an issue with the "Feature request" template. Requests
that fit the principles above are added here.

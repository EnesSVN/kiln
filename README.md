# Kiln

[![CI](https://github.com/EnesSVN/kiln/actions/workflows/ci.yml/badge.svg)](https://github.com/EnesSVN/kiln/actions/workflows/ci.yml)

Drag and drop a site, download a Next.js repo that looks hand-written.

[Türkçe](README.tr.md)

<!-- TODO: ~15 second GIF of /edit: drag a block, change the theme, click
     "Download project". Save it as docs/demo.gif and add it here:
     ![Kiln editor](docs/demo.gif) -->

**Live demo:** [kiln-brown.vercel.app](https://kiln-brown.vercel.app) · open
[the editor](https://kiln-brown.vercel.app/edit) and download a project.

```bash
npm install
npm run dev
```

`/` landing · `/edit` editor · `/preview/kepenk` demo sites

Node 22.22.2 or newer, or Node 24.15 or newer (`.nvmrc` is included).
The editor tests (jsdom) need these; older 22.x releases fail there.

---

## Why

Site builders produce sites that work, but the output belongs to them:
a runtime, generated class names, locked templates. Kiln's output contains
no Kiln.

> **The code you download is the exact code the studio runs.
> No transformation, no codegen, byte-for-byte.
> Only the comments follow your site's language.**

This is a tested claim, not a slogan. On every run `scripts/verify-export.mjs`
unzips the download and compares every block and `lib/` file with the
studio's source (the one regenerated file is `blocks/index.ts`, which lists
only the blocks you used). It then runs `npm i && npm run build` and checks
that the build passes **without a single warning**.

For any site that is not Turkish the files are byte-for-byte copies of the
source. For a Turkish site the README and code comments are downloaded in
Turkish; the check then compares both outputs with comments stripped and
confirms that not one character of code changed. The translations live in
`scripts/comments.tr.txt`.

```bash
npm run verify:export
```

CI runs the same check on every push to `main` and on every pull request,
on Node 22 and 24.

## Architecture

```
                 ┌──────────────┐
                 │  blocks/     │  plain React. Imports NOTHING from Puck.
                 │  lib/        │  resp(), Reveal, SplitText, render
                 └──────┬───────┘
                        │ the same files, two ways
          ┌─────────────┴─────────────┐
          ▼                           ▼
   ┌─────────────┐            ┌───────────────┐
   │  puck/      │            │  template/    │  .tpl skeleton
   │  field      │            │  package.json │
   │  definitions│            │  layout/page  │
   └──────┬──────┘            └───────┬───────┘
          │ NEVER SHIPS              │
          ▼                           ▼
     ┌─────────┐   site.json    ┌───────────┐
     │  /edit  │ ─────────────► │ lib/export│ ──► site.zip
     │  Puck   │                │  + jszip  │
     └─────────┘                └───────────┘
          │                           │
          ▼                           ▼
    browser storage            npm i && npm run dev
```

Data flow:

```
[edit]     Puck → onChange → Site → browser storage (500 ms debounce)
[preview]  data/demos/*.json → generateStaticParams → SSR
[export]   generated/files.mjs + Site → JSZip → Blob → download
```

No server. No API routes. No database. The full walkthrough is in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## What's in it

- **41 blocks** — announcement bar, 3 headers, language switch, 3 heroes, about, services,
  features, steps, gallery, video, carousel, before-and-after slider,
  countdown, stats, logo strip, team, pricing, comparison table, menu and
  price list, testimonials, FAQ, blog post list, post header, post body,
  call to action, booking, newsletter signup, contact, hours and location,
  WhatsApp button, footer, a collection list, and a columns block you fill
  with headings, text, images and buttons
- **Collections** — typed lists such as projects, products or people: define
  the fields once, fill in the entries, show them on any page. In the
  downloaded project each entry is its own file under `content/collections/`,
  and each collection is also published as `/<name>.json`. Optionally every
  entry gets a page of its own at `/<collection>/<entry>`
- **A checked hand-off** — the downloaded project has `npm run check`, which
  validates `content/site.json` and the entry files against
  `content/site.schema.json` and names each problem with its line, and its
  README explains how to take a new download in with git without losing
  hand edits
- **Change blocks freely** — every block has an Appearance group (corners,
  text size, content width, alignment, background) with presets and a
  custom value; image blocks choose the image's side and shape; headers
  take a logo image
- **Responsive from the schema** — you write `{base, md, lg}`, not media
  queries. The scale is fixed: an arbitrary value is rounded to the nearest
  step (so Tailwind never sees a class it did not compile) and a warning is
  printed in development.
- **Theme panel** — 6 colors, a heading and a body font picked from 8
  Google Fonts (served with next/font, no CDN), 4 type sizes, corner
  radius, density. Four ready-made themes.
- **0 KB animation** — scroll reveals and word-by-word headings are plain
  CSS transitions. There is **no client component** for animation:
  `Reveal` and `SplitText` run on the server and the visibility trigger is
  a ~15 line inline script at the end of `<body>`. In the raw HTML the
  heading is a single uninterrupted string.
- **Image upload** — pick a file or drop it on the field; the browser
  resizes it to 400/800/1600 px and converts it to WebP. In the studio
  images are kept in the browser's IndexedDB, so a few photos do not fill
  the storage quota. In the downloaded
  repo it is a **real file under `public/images/`** — there is no base64 in
  the output (`verify:export` checks this). An uploaded photo can be
  **cropped** in the editor (free, square, 4:3, 3:2, 16:9, 3:4), and any
  image can get a **focal point** that stays in view when a block trims
  it to its own shape.
- **Contact form** — no JavaScript. Put a form service or your own server
  in the block's "Form submit URL" field (for example
  [FormSubmit](https://formsubmit.co), which works without an account:
  `https://formsubmit.co/you@yourdomain.com`) and messages go there. If the
  field is empty the form opens the visitor's mail app, addressed to the
  form recipient email (or the contact email). That often does nothing on
  phones or for webmail users, so fill it in. With neither a URL nor an
  email, the form is not shown on the site.
- **Multiple pages** — add, rename, reorder and delete pages in the Pages
  panel. The top menu, announcement bar and footer are shared, so a change
  on one page shows on every page. A new page can go straight into the
  menu, and changing a page's address updates every link to it. In the
  export each page is its own route.
- **Two languages** — pick a second language in Site settings and the site
  gets a home page for it at `/en` (or whichever code you chose). Any page
  can get a translation (`/en/about`) from the Pages panel. The language
  switch block links each page to its version in the other language, or to
  that language's home page when there is none. Each page states its own
  language in `<html lang>`, translated pages are paired with `hreflang`
  (also in the sitemap), and blog lists show only posts in the page's
  language. Both the Next and the Astro output support it.
- **SEO per page** — each page has its own search title, description and
  share image (empty fields fall back to the site's). Pages without a
  share image get a card drawn with their name at build time. A page can be
  hidden from search engines, which also keeps it out of the sitemap.
  `verify:export` checks the title, description, canonical address and
  share image of every page and the sitemap.
- **Blog** — tick "Blog post" when you add a page and give it a date: it
  starts with a post header and a post body, and every "Blog posts" block
  lists it, newest first, with its description and cover. The post body
  takes a little Markdown (`##` headings, lists, `**bold**`, links). In the
  editor a post is a page you design on the canvas; in the downloaded
  project the blog is a collection, each post its own file under
  `content/collections/blog/`, built at the address it always had. The
  export stays static: each post gets an `article` share card and
  `BlogPosting` JSON-LD, and the sitemap uses its date.
- **Your own blocks** — write a React component in the editor (or open a
  `.tsx` file) and use it like any other block: its fields show in the
  settings panel, it is drawn on the canvas and it downloads as
  `blocks/Custom/<Name>.tsx`. The editor compiles it in the browser and
  refuses imports and patterns that would not build in the downloaded
  project. See [docs/CUSTOM-BLOCKS.md](docs/CUSTOM-BLOCKS.md).
- **Astro output** — pick "Astro" next to the download button and the
  same site comes out as an Astro project: the same blocks and content,
  every page and blog post a static `.html` file, the same SEO tags,
  sitemap, robots.txt and JSON-LD. Fonts are self-hosted by Astro's own
  fonts API. Only the Carousel ships JavaScript (as an island); pages
  without it ship none. Astro pages have no drawn share card: a page
  without a share image is shared without one.
- **Round trip** — open the downloaded zip (or its `content/site.json`)
  in the editor and keep editing (Next or Astro). Single-page projects downloaded before
  multiple pages existed (`content/page.json`) still open. Images come back from the zip; the file
  is checked against the schema and unknown block types are named.
- **Version history** — the History panel lists earlier states of the
  site and restores one. A version is kept each time you come back to edit
  and every 10 minutes while you work, and before "Start over" or deleting
  a page, so those can be undone. Kept in the browser, like the site.
- **Send to GitHub** — Export → Send to GitHub puts the project (Next or
  Astro) into a repository in your own GitHub account, straight from the
  browser with a token you create; no Kiln server is involved. Then connect
  that repository on Vercel or Netlify once, and every later send publishes
  the new version.
- **Clean export** — only the blocks you used, only the npm packages they
  need, and an `@source inline` line with only the spacing classes your
  page uses.
- **Editor UI in English and Turkish.** The site's own language is set per
  site and decides the language of the downloaded README and comments.

## Out of scope

On purpose, not "coming soon":

- User accounts, sessions, a server, a database
- A hosted CMS or content served at request time (collections are files in
  the project and are built into static pages, blog posts included)
- Client-side JavaScript in your own blocks (`"use client"`) and custom CSS
  files. The built-in Carousel is the only block that ships JavaScript
- A theme marketplace

## Docs

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — how the studio, the
  schema and the export fit together
- [docs/BLOCKS.md](docs/BLOCKS.md) — write a new block, step by step
- [docs/CUSTOM-BLOCKS.md](docs/CUSTOM-BLOCKS.md) — your own block, written
  in the editor
- [docs/DESIGN.md](docs/DESIGN.md) — visual decisions: type scale, spacing
  rhythm, cards and images. The blocks follow it.
- [CONTRIBUTING.md](CONTRIBUTING.md) — setup, tests, pull requests
- [CHANGELOG.md](CHANGELOG.md) — release notes

## License

MIT-0 (MIT No Attribution) — see `LICENSE`. The code you download is yours: you do not have to keep a license notice in it. Contributions are welcome, see `CONTRIBUTING.md` and
`CODE_OF_CONDUCT.md`.

## Notes

**Fonts are not preloaded.** The theme panel offers eight fonts, and
preloading all of them tied ~450 KB to every page and pushed LCP to 5.6 s.
Fonts now load when the CSS refers to them (`display: swap`). The downloaded
site does not have this problem: it only declares the two fonts you picked.

**The build needs a network.** `next/font/google` downloads fonts at build
time; after the first build `.next/cache` takes over. In an offline
environment both the studio build and the export build fail.

**Vercel:** no extra settings. `npm run build` is enough — `prebuild` runs
the bundler itself. The build machine needs to reach `fonts.googleapis.com`
(it can on Vercel by default).

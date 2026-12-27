# Contributing

Thanks for helping. Kiln is small on purpose, so a good first contribution
is usually a block, a theme preset, a translation fix or a bug report with
a site JSON that reproduces it.

Please read the [Code of Conduct](CODE_OF_CONDUCT.md) first.

## Setup

Node 22.22.2 or newer, or Node 24.15 or newer (there is an `.nvmrc`, so
`nvm use` is enough). The editor tests run on jsdom, which needs these
versions; on an older 22.x `npm run test:editor` does not start.

```bash
npm install
npm run dev
```

`scripts/bundle.mjs` runs automatically before `npm run dev`, `npm run
build` and `npm run typecheck`, and writes the `generated/` folder. That
folder is not in version control.

Open `/edit` for the editor, `/preview/kepenk` for a demo site.

## Principles

Every change has to keep these true. Each one is checked by a test, not by a
promise.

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

## The one architectural rule

Files in `blocks/` import **nothing** from Puck. The editor's field
definitions live in `puck/` and never go into the zip. If this split breaks,
the "clean output" claim breaks with it; `npm run verify:export` checks it.

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains the rest of the
layout.

## Adding a block

Follow [docs/BLOCKS.md](docs/BLOCKS.md). In short:

1. `blocks/<Group>/<Name>.tsx` — plain React, no Puck import
2. `puck/<name>.config.ts` — field definitions only
3. register it in `blocks/index.ts`
4. add it to `components` and `categories` in `puck/config.tsx`
5. one-line description in `lib/block-info.mjs`, labels in `lib/i18n.ts`
6. use it in a demo site, then `npm run thumbs`

Shared `lib/` files that blocks import are shipped automatically: the
bundler follows the imports of `blocks/` and `template/`
(`scripts/shipped-files.mjs`). A shipped `lib/` file may only import
`react`, `next` or other shipped files; anything else stops the bundler
with an error instead of producing a broken zip. When the exported file
list changes on purpose, update the snapshot with `KILN_SNAPSHOT=1 npm test`
and review the diff.

## Code style: English only

Write code in English: identifiers (variables, functions, components,
types, props and field keys), file and folder names, code comments, test
titles and developer-facing messages. Turkish belongs only where users read
it: interface strings and their Turkish translations in `lib/i18n.ts`,
demo content, `README.tr.md` and `scripts/comments.tr.txt`. If a saved
site used an old Turkish key, read it through a migration in
`lib/schema.ts` or `lib/storage.ts` rather than keeping the old name in
the code.

## Comments and translations

Shipped files (blocks, shared `lib/` files, `template/`) are commented in
English. When you add or change such a comment, add its Turkish version to
`scripts/comments.tr.txt`. If the site is Turkish, that is what the
download contains; every other language gets the English source as it is.
`npm run i18n:check` lists missing or stale entries with their file names.
Studio-only files (`app/`, `puck/`, most of `lib/`) do not need this.

If a block uses a new npm package, the bundler finds it on its own and adds
it to the exported `package.json` **only** when that block is used. Ask in
an issue before adding any new package.

## Thumbnails

```bash
npm run thumbs
```

Renders every block on its own at `/thumb/<Block>` and saves a 320×200 WebP
under `public/thumbs/`. Screenshots are never taken by hand, so a thumbnail
can never drift away from the block. Sample content comes from the demo
sites (`lib/thumb-samples.ts`), so the thumbnail shows something a user can
really build.

It uses the Chrome on your system, no new npm package. To point at another
one: `CHROME_PATH=/path/to/chrome npm run thumbs`. It needs a production
server and runs `next build` itself when needed.

A block without a thumbnail still works: the drawer shows a grey box with
its initials and does not request the missing file.

## Tests

```bash
npm run typecheck
npm test
npm run test:editor
npm run i18n:check
npm run verify:export                        # default demo
npm run verify:export data/demos/bahce.json  # a specific site
npm run verify:export -- data/demos/bahce.json --astro   # the Astro output
npm run verify:roundtrip                     # download, hand edits, import, download again
```

`test:editor` opens the real editor in jsdom (Vitest + Testing Library,
`tests/editor/`): adding and editing every block, pages, blog posts, SEO
fields, image upload into IndexedDB, autosave and reload, language, theme,
site settings, and the project zip going out and coming back. Drag and
drop, real image decoding and the look of the page need a real browser and
are not covered there.

`verify:export` builds a zip, unpacks it into a temp folder, runs `npm i`
and `npm run build`, and exits with 1 if the build reports an error **or a
warning**. It also checks that no studio dependency leaked, unused blocks
and packages are absent, all text is in the JavaScript-free HTML, fonts are
self-hosted, the `prefers-reduced-motion` and `scripting: none` fallbacks
are in place, and client components are limited to the expected set (only
the Carousel, and only when it is used).
It also runs the project's own `npm run check` on the untouched download,
which must pass.

`verify:roundtrip` follows the path a project takes back into the editor:
it downloads a site, makes hand edits under git (a block prop, an added
route, a deleted file, a collection entry), imports the zip, downloads
again, runs the README's own merge commands and builds the merged project.
It fails if a hand edit is lost or the build breaks. `-- <site.json>
--astro` picks the site and the output, as for `verify:export`.

With `--astro` it does the same for the Astro output. The Astro build
downloads the two Google fonts itself; on a machine that cannot reach
Google, `KILN_VERIFY_FONTS=skip` lets the font warnings through and
skips the self-hosting check. CI does not set it.

GitHub Actions (`.github/workflows/ci.yml`) runs all of this plus `npm run
build` on Node 22 and 24 for every pull request.

## Pull requests

- Keep one change per pull request.
- `npm run typecheck`, `npm test`, `npm run test:editor`, `npm run
  i18n:check` and `npm run verify:export` should pass.
- For visual changes, attach screenshots at 375, 768 and 1280 px.
- User-facing changes get a line under "Yayınlanmadı" (unreleased) in
  `CHANGELOG.md`. Writing it in English is fine.

## Reporting bugs

Use the bug report template. A site JSON ("Download JSON" in the editor)
that reproduces the problem is the most useful thing you can attach.

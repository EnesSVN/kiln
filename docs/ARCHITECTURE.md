# Architecture

Kiln has two products in one repo: the **studio** (the editor you run with
`npm run dev`) and the **export** (the Next.js or Astro project a user
downloads).
Most of the design follows from one rule: the files that make up the
export are ordinary studio files, shipped as they are.

## Folders

```
app/            the studio's own Next.js app
  page.tsx        landing page, rendered from data/landing.json
  edit/           the editor (Puck) and its panels
  preview/        demo sites and /preview/current (your site)
  thumb/[type]/   one block in isolation, for drawer thumbnails
blocks/         plain React blocks            → shipped
lib/            shared code; some files ship   → partly shipped
puck/           Puck field definitions         → never shipped
template/       .tpl files for the exported app → shipped, rendered
scripts/        bundler, verify, thumbs, i18n check, tests
data/           landing page and demo sites as site JSON
                (landing-tr.json: Turkish copy of the landing, used by tests)
tests/          node:test unit tests; tests/editor/ Vitest editor tests (jsdom)
generated/      bundler output (not in git)
```

## The split: `blocks/` and `puck/`

A block is a React component that knows nothing about the editor.
`blocks/CTA/CTA.tsx` exports `CTA` and `CTAProps` and nothing else. The
editor's view of the same block, its fields, labels and default props,
lives in `puck/cta.config.ts` and points at the component.

Files in `blocks/` must not import from `@puckeditor/core` or from `puck/`.
If they did, the export would either break or drag the editor along.
`verify:export` fails when a studio dependency leaks into the output.

`puck/config.tsx` collects every block config, translates field labels for
the English UI (labels are written in Turkish and looked up in
`lib/i18n.ts · LABELS`), adds the lock button and the click-to-add drawer,
and renders the canvas root that injects the theme tokens.

## The schema

`lib/types.ts` holds the plain TypeScript types (`Site`, `Page`, `SiteNode`,
`Tokens`, `Image`, `Link`, `Animation`, `Responsive<T>`). It ships with the
export, so it has no runtime imports.

`lib/schema.ts` holds the matching `zod` schemas and stays in the studio.
At the bottom of the file a few `Assert` types make the build fail if the
schema and the types drift apart. `parseSite()` is the only door into the
editor: anything loaded from storage, a file or a demo goes through it.

A site is:

```jsonc
{
  "id": "…",            // storage key
  "version": 2,
  "meta":   { "title", "description", "lang", "ogImage?", "business?" },
  "tokens": { "colors", "font", "scale", "radius", "spacing" },
  "pages":  [
    { "slug": "",      "title": "Home",  "nodes": [ { "id", "type": "HeroSplit", "props": { … } } ] },
    { "slug": "about", "title": "About", "description?": "…",
      "seoTitle?": "…", "ogImage?": "…", "noindex?": true, "nodes": [ … ] },
    { "slug": "first-post", "title": "First post", "post?": { "date": "2026-11-18" },
      "nodes": [ … ] }
  ],
  "locked": [ "…" ]     // editor state, removed on export
}
```

`type` is a key in `blocks/index.ts`. `props` are passed to the block as
they are.

### Pages

A site has at least one page, and exactly one of them is the home page
(`slug: ""`, served at `/`). Every other page lives at `/slug`. A slug is
lower-case letters, digits and single hyphens, unique in the site, and not
one of the reserved paths in `RESERVED_SLUGS`: the site's own files
(`sitemap`, `robots`, `manifest`, `icon`, `apple-icon`, `opengraph-image`,
`twitter-image`), `api`, the error pages `404` and `500`, and `index`, which
would land on the home page's file. The rules are in `lib/pages-core.mjs`;
the schema and the editor both call `slugIssue()`.

A page's `<title>` is its `seoTitle`, or else "Page | Site" ("Site" alone on
the home page); an empty description or share image falls back to `meta`.
`pageTitle()`, `pageDescription()` and `pageImage()` in
`lib/pages-core.mjs` hold these rules for the studio; the export writes the
same rules once more as `pageMetadata()` in `app/content.ts`, and
`verify:export` compares the built HTML of every page against the studio's
answer. A page without a share image gets a card drawn at build time
(`app/opengraph-image.tsx`, `app/[slug]/opengraph-image.tsx`, both using
`app/og-card.tsx`). `noindex` adds a robots meta tag and drops the page
from the sitemap.

### Blog posts

A blog post is an ordinary page with `post: { date }` (`YYYY-MM-DD`). The
home page is never listed as a post. Its title is the page's name, its summary the
page's description and its cover the `cover` of its `PostHeader` block.
`postSummaries()` in `lib/posts.ts` turns the pages into that list, newest
first, and `Render` hands it to every `BlogList` block as `posts`, and the
page's own entry to `PostHeader` as `post`. These two props are never
stored in the JSON: the editor canvas fills them from the pages store, the
previews and the export from the site. The `Article` block reads its `body`
through `lib/rich-text.ts`, a small Markdown subset that turns into
ordinary elements, so the post's text is in the HTML without JavaScript.

In the export a post gets `og:type` `article` with its date, a
`BlogPosting` JSON-LD script, and its date as `lastModified` in the
sitemap. Without its own share image it uses its cover, unless the cover is
an SVG, which social networks don't show.

In the downloaded project the blog is a collection. `splitPosts()` in
`lib/collections-core.mjs` takes the posts out of `content/site.json` and
writes each one as `content/collections/blog/<slug>.json`: the page without
its slug, since the file name is the address (a second-language post goes
in `content/collections/blog/<lang>/`). `site.json` lists the blog among
the collections as `{ "name": "blog", "kind": "posts", "fields": [] }`;
when a collection of the site's own is already called `blog`, the posts take
`posts`. The project's `content.ts` reads the files back in as pages, so
every route, the sitemap and the share cards see them as before and each
post keeps its address. The language home pages never move. Import runs
the reverse, `joinPosts()`, before the collection entries are read, and the
schema drops the `posts` entry, since in the studio a post is a page. The
export writes the posts last, by address, the order the import reads them
back in, so a project imported and downloaded again comes out the same.
This is why the record is version 4: a version 3 editor would read the post
files as collection entries and lose the posts, so it refuses the file.

Version 1 had no pages: the blocks sat in `nodes`. The schema still reads
it. `migrateToPages()` (in `lib/pages-core.mjs`) runs before validation and
turns such a site into one of the current version, with one home page, so old browser
records, "Download JSON" files and the `content/page.json` of older zips
keep opening. The exporter runs the same step, so it accepts both.

The top menu, announcement bar and footer are **shared**: when a page is
added they are copied to it with the same `id`. Editing such a block on one
page writes the change to every block with the same `id` and `type`
(`writePageNodes()` in `lib/pages.ts`). Adding a page turns the
shared blocks' `#section` links into `/#section`, so they still reach the
home page from elsewhere, and can add the new page to the menu. Renaming a
page's address rewrites every link to it; deleting a page removes the
links to it from link lists.

### Two languages

`meta.altLang` (two lower-case letters, different from `meta.lang`) makes
the site bilingual. The second language has no separate page list: its
pages are the ones whose slug is the code (`"en"`, its home page) or
starts with it (`"en/about"`). `slugIssue()` accepts that prefix only
when `altLang` is set, and the schema requires the second language's home
page. A second-language page may carry `translationOf`: the slug of the
primary-language page it translates. The two home pages pair implicitly.
`lib/pages-core.mjs` holds the rules: `pageLang()`, `langHomePage()`,
`translationPeer()` and `langLinks()`, which builds the rows of the
`LanguageSwitch` block (a translation, or else the other language's home
page). Shared blocks are shared per language: a translation takes the
menu and footer of its language's home page, not the primary ones.

`addSecondLang()`, `createTranslation()` and `removeSecondLang()` in
`lib/pages.ts` add the language (copying the home page with fresh ids),
open a translation and remove the language again.

In the export, `app/content.ts` (and `src/content.ts`) writes the same
rules once more: `pageLang()`, `languagesFor()`, `languageAlternates()`
and `postsFor()`. Next keeps `<html lang>` in the root layout, so a
bilingual Next project has no `app/layout.tsx`: each language gets its own
route group with a root layout (`app/(site)/layout.tsx`,
`app/(en)/layout.tsx`) that wraps the shared shell in `app/shell.tsx`, and
the 404 page is `app/global-not-found.tsx`. Astro writes the second
language's pages under `src/pages/en/`. `verify:export` builds
`tests/fixtures/bilingual.json` in CI and checks every page's `<html lang>`,
its `hreflang` links, the language switch links and the sitemap.

Puck edits one page at a time. `siteToPuckData(site, slug)` and
`puckDataToSite(data, site, slug)` in `puck/adapter.ts` take the page.
The link field offers the current page's section ids, the other pages and
their sections (`lib/pages-store.ts`), and warns about a path or section
that does not exist.

## Responsive values and the spacing scale

A spacing prop is either a number or `{ base, md?, lg? }`. `resp()` in
`lib/responsive.ts` turns it into Tailwind classes:

```ts
resp({ base: 32, md: 64 }, "p")  // "p-8 md:p-16"
```

The scale is fixed (0, 4, 8 … 96) and lives in one file, `lib/scale.mjs`.
The blocks (`lib/responsive.ts`), the schema test and the exporter all
read it from there, and it ships with the site. Tailwind only compiles
classes it can find in source files, so arbitrary values like `p-[37px]`
would silently do nothing. Off-scale numbers are rounded to the nearest
step instead.

Because these classes are built at runtime from JSON, Tailwind cannot see
them. The studio safelists all of them in `app/globals.css`. The export is
stricter: it collects only the classes the page actually produces and
writes a single `@source inline(...)` line.

## Rendering

The same renderer, `lib/render.tsx`, runs in three places:

- the landing page (`app/page.tsx`, from `data/landing.json`),
- `/preview/[id]` and `/preview/current`,
- the exported `app/page.tsx` (Next output; the Astro output renders the
  nodes in `src/components/Blocks.astro` instead).

The Puck canvas is a fourth renderer: Puck calls each block's `render`
directly. `puck/config.tsx` wraps that call so the block receives the
site's language, the same way `Render` passes it.

Blocks get the site language as a `lang` prop and use it only for fixed
strings such as aria labels (`lib/block-text.ts · bt()`). Everything the
user typed is passed through untouched.

## Theme

`lib/tokens-core.mjs` turns `Tokens` into CSS custom properties
(`--c-bg`, `--c-primary`, `--fs-h1`, `--radius`, `--pad-section` …).
Blocks only read these variables, never fixed colors or sizes. The studio
injects them with a `<style>` tag (into the Puck iframe for the canvas);
the export writes them to `app/tokens.css`.

Fonts come from `lib/font-catalog.mjs`, eight Google Fonts. The studio
and the Next output load them with `next/font`, the Astro output with
Astro's fonts API. The export declares only the heading and body font the
site uses.

## Animation

`lib/Reveal.tsx` and `lib/SplitText.tsx` are server components. They add
`data-anim` attributes and CSS variables; the transitions live in CSS and a
short inline script at the end of `<body>` adds a class when an element
scrolls into view. `prefers-reduced-motion` and `scripting: none` both
show the content immediately. Inside the editor canvas animations are
switched off (the iframe does not scroll, so an observer would never fire)
and can be replayed with a button.

## Storage

The studio has no server. `lib/storage.ts` is the only file that reads and
writes site records in `localStorage`. A few small editor preferences live
there too, each next to the code that uses it (the chosen project type in
`useDownloads`, a mark in `useCustomBlocks` that notices when drawing a
custom block crashed the last session). Sites are keyed by `site.id`,
saved with a 500 ms debounce, and flushed on `beforeunload` and when the
tab is hidden. A record that fails the schema is never dropped silently:
the editor shows what is wrong and offers the raw JSON as a download.

Version history lives next to the sites, one key per site
(`kiln:gecmis:<id>`), so a full history never blocks saving the site
itself. When a save overwrites a state and the last version is at least
ten minutes old, the overwritten state goes into the history with the time
it was saved: the state at the start of every editing session ("how it was
yesterday") and one every ten minutes in a long session. "Start over",
deleting a page or a custom block, and restoring a version first store the
current state as a version, so those can be undone straight away. Users
can also keep a named version. At most 30 versions stay; the extra ones
are dropped oldest first from days that have more than one, and named
versions last. A small summary key (`kiln:gecmis-ozet:<id>`) is read on
every save, so the full history is only parsed when a version is taken.
Images in versions stay references, and the image clean-up counts them as
used.

Uploaded images live in IndexedDB (`lib/image-store.ts`), because a few
photos as data URIs would fill the `localStorage` quota. The site in
memory still holds data URIs, so the canvas, "Download JSON" and the
export see real images. Only the saved record changes: an image becomes a
short reference (`kiln-img:<sha256>`), and only after IndexedDB has
confirmed the write. If IndexedDB is not available the record keeps the
data URI, which is the old behaviour. On start-up the editor moves images
out of older records and deletes images no record refers to. An image that
cannot be found again (site data cleared) stays as a reference, the editor
says so, and the export refuses to run until it is replaced.

The editor page itself only wires things together. The behaviour is in
`app/edit/hooks/`: `useAutosave` (saving, flush, ⌘S, second tab),
`useSiteActions` (loading, changes, open/new/rename/start over, import,
adding, picking, renaming, moving and deleting pages, version history),
`useDownloads` and `useCanvasWarnings`.

## Export

The export runs entirely in the browser.

```
scripts/bundle.mjs      (predev / prebuild / pretypecheck)
   reads blocks/, shipped lib/ files, template/, public/
   the shipped lib/ files are found by following imports
   (scripts/shipped-files.mjs); there is no hand-written list
   writes generated/files.mjs:
     FILES         path → source text
     SHIPPED_LIB   the lib/ files that go into every download (one list
                   for every site: a lib file used only by a block the site
                   does not use still ships; it builds, and no page loads it)
     SHIPPED_LIB_ASTRO   the same for the Astro output
     BLOCK_FILES   block type → file
     RESP_USAGE    block type → [prop, class prefix] pairs found by resp()
     DEPS          the installed versions of next, react, tailwind…
     BLOCK_DEPS    npm packages a block imports (e.g. Carousel → embla)
     PUBLIC_ASSETS files under public/, base64
     COMMENTS_TR   character ranges of comments and their Turkish text

lib/export-core.mjs     buildProjectFiles(site, bundle, { target })
   target is "next" (default) or "astro"; the steps below are for Next
   1. moves embedded images (data URIs) to public/images/
   2. refuses to export an image without alt text
   3. copies the used blocks and the shipped lib/ files
   4. regenerates blocks/index.ts with only the used blocks
   5. writes content/site.json, app/content.ts and app/tokens.css;
      app/page.tsx is the home page, app/[slug]/page.tsx (only when the
      site has more than one page) builds the others, and the sitemap
      lists them all
   6. renders template/*.tpl (fonts, deps, @source inline, metadata)
   7. copies the public/ files the site refers to

lib/export.ts           JSZip → Blob → download (browser); exportFiles()
                        gives the same files unzipped for lib/github.ts
scripts/verify-export.mjs   the same core in Node, then npm i + build
```

`export-core.mjs` is plain JavaScript so that the browser and the Node
verify script run the exact same code. `tests/export-files.test.mjs` keeps
a snapshot of the exported file list for a few sample sites, so a file
that silently stops shipping (or starts) fails `npm test`. The comments in shipped files are
written in English. When the site language is Turkish, the export swaps
each comment for its Turkish version from `scripts/comments.tr.txt`; the
code between comments is not touched.

### Sending to GitHub

`lib/github.ts` sends the same files to a repository in the user's own
GitHub account, from the browser (Export → Send to GitHub,
`app/edit/GitHubPanel.tsx`). There is still no server: the browser calls
api.github.com directly with a fine-grained token the user creates and
pastes. "Sign in with GitHub" is not used on purpose, because GitHub's
OAuth token exchange cannot be called from a browser (no CORS, and the web
flow needs a client secret); it would need a server.

One send is one commit, built with the Git Data API: text files go inline
in a single tree request, images become blobs. The tree has no
`base_tree`, so the commit holds exactly the exported project, and the
branch moves forward to it with an ordinary update, never a forced one.
An existing repository is changed only after the user agrees; the
repository a site was sent to before (remembered per site in
localStorage, with its real visibility) is updated without asking again,
unless its visibility is not the one ticked: a send never changes a
repository's visibility, so a public one is never sent to as if private.
The send runs in the editor page (`app/edit/hooks/useGitHubPublish.ts`),
not in the panel: it goes on when the panel closes, one send at a time,
and its question and result belong to the site it started for. The token stays in memory
unless the user ticks "remember". Publishing is left to Vercel or Netlify:
the panel links to their import pages, and after the repository is
connected each send deploys by itself.

### Astro output

`buildProjectFiles(site, bundle, { target: "astro" })` writes an Astro
project from the same site. The blocks, `content/site.json`, the shipped
`lib/` files, the images and the custom blocks are the same files; only
the frame around them changes (`template/astro/`):

- `src/pages/index.astro` and, when the site has more than one page,
  `src/pages/[slug].astro` with `getStaticPaths`. `build.format: "file"`
  and `trailingSlash: "never"` put each page at `dist/<slug>.html`, so
  the addresses match the canonical URLs.
- `src/components/Blocks.astro` renders the nodes. A block whose file
  says `"use client"` (the Carousel) is imported by name and rendered
  with `client:visible`, since Astro only sees the directive on an
  imported component; every other block is plain HTML.
- `src/layouts/Layout.astro` writes the same head tags as the Next
  metadata (title, description, canonical, robots, Open Graph, Twitter,
  icons, manifest) and the same JSON-LD. There is no drawn share card.
- `src/pages/sitemap.xml.ts`, `robots.txt.ts` and `manifest.webmanifest.ts`
  are static endpoints. The site address comes from `SITE_URL` in `.env`.
- Fonts use Astro's fonts API with `subsets: ["latin", "latin-ext"]` and
  the weight range from `lib/font-catalog.mjs` (without a range Astro
  downloads only 400).

`SHIPPED_LIB_ASTRO` is found the same way as `SHIPPED_LIB`, starting from
the blocks and `template/astro/` instead of `template/app/`, so
`lib/render.tsx` (the renderer that the Next pages call) is not shipped:
`Blocks.astro` renders the nodes itself. `.astro` files
have their frontmatter comments translated like any other file.

### Your own blocks

`site.custom` holds blocks the user wrote: `{ name, source }`, the text of
one `.tsx` file (docs/CUSTOM-BLOCKS.md). The rules live in
`lib/custom-block-core.mjs`, plain JavaScript like the export core, so the
editor, the export and the zip import read the same checks.

- Editor: `lib/custom-block.ts` compiles the source with the project's own
  TypeScript (`transpileModule`, loaded only when a site has such a block)
  and runs it with a `require` that only knows the allowed modules. The
  Tailwind classes in the source are compiled with Tailwind's own
  `compile()` and injected into the canvas (`lib/custom-store.ts`). Puck gets
  one component per block (`puck/config.tsx · customBlockConfig`); a block
  that does not compile keeps its place on the page as a placeholder.
- Export: the source is written to `blocks/Custom/<Name>.tsx` as is,
  registered in `blocks/index.ts` with a default import, and removed from
  `content/site.json`. `resp()` calls in the source are parsed into
  `RESP_USAGE` entries so the spacing classes are listed.
- Import: `lib/import-site.ts` reads `blocks/Custom/*.tsx` from the zip
  back into `site.custom`, and the editor asks before it opens a file
  that contains code.

### What `verify:export` checks

It builds a zip from a site JSON (the kepenk demo by default), unpacks it
in a temp folder, and checks that:

- no studio package (`zod`, `@puckeditor/core`, `jszip`) or studio file
  leaked into the output, and unused blocks and their packages are absent;
- every local image the page refers to is in the zip, and no base64 image
  is left in the output;
- the Turkish output is byte-identical to the source and the English
  output differs only in comments;
- `npm install` and `npm run build` succeed **with no warnings**;
- all text is present in the server HTML of **every page** (works with
  JavaScript off), fonts are self-hosted, motion fallbacks are in place,
  and the only client component is the Carousel (when it is used);
- on a bilingual site, every page has its own `<html lang>`, translated
  pages carry `hreflang` links (and untranslated ones none), and the
  language switch links where the studio says it should;
- every link to another page's section (`/process#faq`) finds that
  section. A path with no page in the site is listed but does not fail,
  since another app on the same domain may serve it.

`--astro` runs the same checks on the Astro output. On top of them it
checks that each page has as many Astro islands as it has Carousels,
that their scripts exist, and that no `process.env` reached the browser.

## Internationalisation

There are two separate languages:

- **UI language** (`lib/i18n.ts`, English or Turkish): the editor's own
  buttons and panel labels. Not shipped.
- **Site language** (`site.meta.lang`): the visitor's language. It decides
  the block's fixed strings (`lib/block-text.ts`, shipped) and the language
  of the downloaded README and comments.

`npm run i18n:check` fails when a field label has no English translation or
a shipped comment has no entry in `scripts/comments.tr.txt`.

## Where to start reading

1. `lib/types.ts` and `lib/schema.ts`
2. One block and its config, e.g. `blocks/CTA/CTA.tsx` and
   `puck/cta.config.ts`
3. `lib/export-core.mjs`
4. `app/edit/page.tsx` and `app/edit/hooks/`

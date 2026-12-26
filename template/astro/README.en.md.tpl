# {{title}}

This is an Astro project. It is not tied to any site builder — every file
outside `node_modules` is yours to edit by hand. The blocks are React
components; Astro turns every page into plain HTML at build time.

## Running it

```bash
npm install
npm run dev
```

Production build (static files land in `dist/`, ready for any static host):

```bash
npm run build
npm run preview
```

## Structure

```
src/
  layouts/Layout.astro    <head>: title, description, share tags, JSON-LD
  components/Blocks.astro draws a page's blocks in order
  pages/index.astro       home page
{{routeTree}}  pages/sitemap.xml.ts    sitemap (pages with noindex are left out)
  pages/robots.txt.ts     points search engines at the sitemap
  pages/manifest.webmanifest.ts
  content.ts              typed access to content/site.json
  styles/globals.css      Tailwind + animation CSS
  styles/tokens.css       color/typography variables
blocks/                   the blocks used on this site
lib/                      resp(), Reveal, shared pieces
content/
  site.json               THE SITE CONTENT — edit the text here
astro.config.mjs          public address, fonts, React and Tailwind
```

## Pages

{{pageList}}{{postNote}}

## Blocks on this site

{{blockList}}

Each block is a single, self-contained file under `blocks/`; edit or delete
it directly.

## Changing the content

Text, images and spacing live in `content/site.json`. Each page is an
entry in the `pages` list: `slug` is its address (`""` is the home page,
`"about"` → `/about`) and `nodes` are its blocks. Edit and save the file;
with `npm run dev` running, the page reloads itself.

{{addPageNote}}

After editing the file by hand, run `npm run check`. It compares the file
with `content/site.schema.json`, the shape of every block on this site, and
names each problem with its line before a build fails on it. Editors that
understand JSON Schema can use the same file for suggestions.

## Changing the colors

`src/styles/tokens.css`. Blocks contain no hard-coded colors; they all read
these variables.

The phone browser's bar color (`theme-color`) and the "add to home screen"
colors are read from `tokens.colors` in `content/site.json`, and the site
icons (`public/favicon.svg`, `public/apple-touch-icon.svg`) are drawn in the
same color. If you change the main color, change these three places too.

## Spacing scale

Spacing is picked from a fixed scale: 0, 4, 8, 12, 16, 24, 32, 48, 64, 96.
A value off this scale in `site.json` is rounded to the nearest step, and a
warning is printed to the console in development.

If you use a new spacing value, add it to the `@source inline(...)` line in
`src/styles/globals.css` as well — otherwise Tailwind will not generate that
class.

## Updating from a new download

A new download is always the whole project. Unpacked over this folder, it
replaces every file it contains, the ones you changed by hand too. With git,
your changes and the new download are merged instead.

Once, right after the first download and before any change of your own:

```bash
git init
git add -A
git commit -m "First download"
git branch export
```

Each time you download the project again:

```bash
git worktree add ../site-export export
git -C ../site-export rm -rq .
unzip -oq /path/to/new-download.zip -d ../site-export
git -C ../site-export add -A
git -C ../site-export commit --allow-empty -m "New download"
git worktree remove ../site-export
git merge export
```

The `export` branch only ever holds downloads; your work stays on your own
branch, and the merge brings in what changed between two downloads. A file
the new download no longer has is removed, and the files you added stay. If
the merge stops on a conflict in `content/site.json`, resolve it and run
`npm run check`. On Windows, unpack with
`Expand-Archive path\to\new-download.zip -DestinationPath ..\site-export -Force` in
PowerShell instead of `unzip`.

What keeps this safe:

- Never commit by hand on `export`, and never merge your branch into it
  (on GitHub, the "Update branch" button does that).
- Take `export` in with a merge commit only: no squash, no rebase.
- Don't revert a merge from `export`; fix it with a new commit.
- Use a separate worktree as above, not `git switch export` in this folder:
  untracked files would go into the download and be deleted later.

If you changed files before the first commit, there is no clean download to
start `export` from. Create it from the new download with
`git switch --orphan export` in a separate worktree, then merge with
`git merge export --allow-unrelated-histories` and resolve the conflicts it
shows. Without git, unpack the new download into a new folder and copy your
own changes over by hand: they are not carried across.

## Notes

- The public address lives in one place, `astro.config.mjs`. It is now
  {{siteUrl}}: the address you entered in the editor, or a placeholder if
  you entered none. The sitemap, `robots.txt`, canonical addresses and
  JSON-LD read it from there. To change it, set the `SITE_URL` environment
  variable on your hosting platform (Vercel, Netlify). `.env` only applies
  on your own computer: it is not committed to git, so the hosting
  platform never sees it. If the address is still `example.com`,
  `npm run build` warns you.
- Each page's search title, description and share image live in its
  entry in `content/site.json`: `seoTitle`, `description`, `ogImage`.
  Anything left empty falls back to the site's `meta`. A page with
  `"noindex": true` is hidden from search engines and left out of the
  sitemap.
- Unlike the Next.js version, no social media card is drawn at build time:
  pages without a share image are shared without one. Fill in `ogImage` (or
  the site's `meta.ogImage`) to get a picture.
- Fonts are downloaded at build time and served from your own domain
  (Astro's font support, `fonts` in `astro.config.mjs`).
- Only the carousel, if the site has one, ships JavaScript to the browser
  (`client:visible` in `src/components/Blocks.astro`). The mobile menu works
  without JavaScript.
- The site icons are `public/favicon.svg` and `public/apple-touch-icon.svg`.
  iOS may ignore an SVG touch icon; for a PNG, add `apple-touch-icon.png`
  and change the name in `src/layouts/Layout.astro` and the manifest.
- An unknown address shows `src/pages/404.astro` (`dist/404.html`), with
  the site's menu and footer.

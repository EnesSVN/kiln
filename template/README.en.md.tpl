# {{title}}

This is a Next.js project. It is not tied to any site builder — every file
outside `node_modules` is yours to edit by hand.

## Running it

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm start
```

## Structure

```
app/
{{routeTree}}  content.ts     typed access to content/site.json
  globals.css    Tailwind + animation CSS
  tokens.css     color/typography variables
  site-url.ts    public address (override with NEXT_PUBLIC_SITE_URL)
  sitemap.ts     reads the address from site-url.ts
  robots.ts      reads the address from site-url.ts
blocks/          the blocks used on this site
lib/             resp(), Reveal, render
content/
  site.json      THE SITE CONTENT — edit the text here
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

`app/tokens.css`. Blocks contain no hard-coded colors; they all read these
variables.

The phone browser's bar color is `themeColor` in `{{layoutFile}}`, the "add
to home screen" colors are in `app/manifest.ts`, and the icon colors are in
`app/icon.svg` and `app/apple-icon.tsx`. If you change the main color,
change these too.

## Spacing scale

Spacing is picked from a fixed scale: 0, 4, 8, 12, 16, 24, 32, 48, 64, 96.
A value off this scale in `site.json` is rounded to the nearest step, and a
warning is printed to the console in development.

If you use a new spacing value, add it to the `@source inline(...)` line in
`app/globals.css` as well — otherwise Tailwind will not generate that class.

## Notes

- The public address lives in one place, `app/site-url.ts`. It is now
  {{siteUrl}}: the address you entered in the editor, or a placeholder if
  you entered none. `sitemap.ts`, `robots.ts` and the social media URLs
  read it from there. To change it, set the `NEXT_PUBLIC_SITE_URL`
  environment variable on your hosting platform (Vercel, Netlify).
  `.env.local` only applies on your own computer: it is not committed to
  git, so the hosting platform never sees it. If the address is still
  `example.com`, `npm run build` warns you.
- Each page's search title, description and share image live in its
  entry in `content/site.json`: `seoTitle`, `description`, `ogImage`.
  Anything left empty falls back to the site's `meta`. A page with
  `"noindex": true` is hidden from search engines and left out of the
  sitemap.
- Pages without a share image get a social media card drawn at build time
  (`app/opengraph-image.tsx`, designed in `app/og-card.tsx`). To use your
  own image, just fill in `ogImage`.
- The site icon is `app/icon.svg`; the icon shown when the site is added to
  a phone's home screen is drawn as a PNG at build time by
  `app/apple-icon.tsx`. To use your own, delete it and add
  `app/apple-icon.png`.
- An unknown address shows `app/not-found.tsx`, with the site's menu and
  footer.

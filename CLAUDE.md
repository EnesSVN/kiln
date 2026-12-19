# Kiln

A drag-and-drop site builder whose output is a clean Next.js repo.

## Rules

1. Files under blocks/ import NOTHING from Puck.
   Puck settings live in the puck/ folder.
2. No hard-coded colours in blocks. Only var(--c-bg), var(--c-fg),
   var(--c-primary) and the like.
3. No hard-coded padding in blocks. The padding prop is OPTIONAL:
   if given, resp(props.padding, "p"); if not, the theme's
   p-[var(--pad-section)] / p-[var(--pad-band)].
4. Every block takes an animation prop and wraps its content in <Reveal>.
5. DON'T USE Framer Motion. Animation = CSS + IntersectionObserver.
6. "use client" only in Carousel. The mobile menu and animation run with
   an inline script, not a client component. Ask me before using it
   anywhere else.
7. alt is required on images, and so is loading="lazy". The one exception
   is the image at the very top of the page (hero, the carousel's first
   slide, a post cover): `<Media eager>` loads it right away, otherwise the
   largest image arrives late.
8. Ask before adding a new npm package.
9. Google fonts always use subsets ["latin","latin-ext"].
   latin alone does not carry Turkish — ğ ş ı İ are in latin-ext.
10. No Turkish in code. Identifiers (variables, functions, components,
    types, props and field keys), file and folder names, code comments,
    test titles and developer messages are written in English. Turkish
    stays only where users read it: interface strings and their TR
    translations, demo content, README.tr.md and the Turkish comment table
    (scripts/comments.tr.txt). Old Turkish keys in saved sites are read
    through migrations, not kept in the code.

## Stack

Next.js 16 App Router · TypeScript strict · Tailwind · zod · jszip
NO database. NO API routes. Storage is in the browser: localStorage
(uploaded images in IndexedDB).

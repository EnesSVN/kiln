## What changes

<!-- One or two sentences. Link the issue if there is one: Closes #12 -->

## Before / after

<!-- For visual changes: screenshots at 375, 768 and 1280 px. -->

## Checklist

- [ ] `npm run typecheck`, `npm test`, `npm run test:editor` and `npm run i18n:check` pass
- [ ] `npm run verify:export -- <site.json> --astro` passes too when the change touches blocks, `lib/` or the export
- [ ] `npm run verify:export` passes (with a site that uses the change, if it touches blocks or the export)
- [ ] No new npm package, or it was agreed in an issue first
- [ ] Code, file names and comments are in English; shipped comments have a Turkish entry in `scripts/comments.tr.txt`
- [ ] User-facing change noted in `CHANGELOG.md`

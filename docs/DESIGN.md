# Design direction

The blocks share one look. These decisions are encoded in `lib/styles.ts`;
when a decision changes, it changes there.

## References
1. https://vitsoe.com — very generous whitespace, sections breathe, nothing feels cramped
2. https://basecamp.com — headings larger than expected, body text small and soft grey
3. https://cal.com — no shadows on cards, a plain, clean grid
4. https://normcph.com — full-width images, no edge margins, little text

## Decisions
- Cards: NO border. They are separated by a tinted surface 3% away from --c-bg.
- Shadows: none.
- Images: flush to the edge, no inner padding.
- Headings are generous, body text is muted (--c-muted).
- Space between sections is clearly larger than space inside a block.

## Typography
- Heading/body ratio: 1.25
- Heading weight 600, body 400
- Line height: headings 1.15, body 1.6
- Maximum text width: 65ch

## Images
- Hero 16/9, card 4/3, gallery 1/1
- object-fit: cover

## Buttons
- Primary filled, secondary outlined, 44px tall, two variants only

## Grid
- Content width 1200px, column gap var(--space-lg), one column on mobile

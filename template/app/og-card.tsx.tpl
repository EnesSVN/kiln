import { ImageResponse } from "next/og";

/**
 * Social media card — drawn at build time in the site's colors.
 *
 * The home page's card (opengraph-image.tsx) and the other pages' cards
 * ([slug]/opengraph-image.tsx) share this design; edit it here to change
 * them all. `next/og` ships with Next — no new dependency, no custom font
 * needed.
 *
 * The card uses `next/og`'s own typeface, not the site's font: putting the
 * site's font on the card would mean downloading a font file during the
 * build. That typeface has a single weight, so no weight is set.
 */
export function ogCard(title: string, subtitle: string, size: { width: number; height: number }) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: {{bgColorJs}},
          color: {{fgColorJs}},
          padding: 80,
          fontSize: 64,
          letterSpacing: -1.5,
        }}
      >
        <div style={{ display: "flex", maxWidth: 1000, lineHeight: 1.15 }}>{title}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 24, fontSize: 28 }}>
          <div style={{ width: 96, height: 12, background: {{primaryColorJs}}, borderRadius: 6 }} />
          <div style={{ display: "flex", color: {{mutedColorJs}} }}>{subtitle}</div>
        </div>
      </div>
    ),
    size,
  );
}

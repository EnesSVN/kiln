import { ImageResponse } from "next/og";

/**
 * The "add to home screen" icon on phones, drawn as a PNG at build time.
 * Next recognizes the touch icon only as PNG or JPG; an SVG file did not
 * become a route and the icon in the manifest returned 404. iOS does not
 * use an SVG touch icon either. The phone rounds the corners itself.
 */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: {{primaryColorJs}},
          color: {{primaryFgColorJs}},
          fontSize: 104,
          fontWeight: 600,
        }}
      >
        {{{iconLetterJs}}}
      </div>
    ),
    size,
  );
}

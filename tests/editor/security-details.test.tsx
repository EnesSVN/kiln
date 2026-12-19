import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { Location, mapUrl } from "@/blocks/Location/Location";
import { Video } from "@/blocks/Video/Video";
import { fileName } from "@/app/edit/edit-utils";
import { slugify as anchorSlug, slugWhileTyping } from "@/puck/fields/AnchorField";
import { ImageError, SVG_LIMIT, imageFromFile, sanitizeSvg } from "@/puck/fields/image-io";

/**
 * Step 26: small security gaps in the blocks and image uploads.
 * Video cover, map address and SVG cleaning.
 */

test("M33: a video cover address with a query string is not broken, and </style> cannot escape", () => {
  const { container } = render(
    <Video url="https://youtu.be/abc12345678" poster={{ src: "https://cdn.x/k.jpg?w=800&h=450", alt: "" }} />,
  );
  const doc = container.querySelector("iframe")!.getAttribute("srcdoc")!;
  // HTML escapes are not decoded inside <style>; the address must stay there as it is.
  const style = doc.slice(doc.indexOf("<style>"), doc.indexOf("</style>"));
  expect(style).toContain('url("https://cdn.x/k.jpg?w=800&h=450")');

  const leaked = render(
    <Video url="https://youtu.be/abc12345678" poster={{ src: 'x"</style><script>alert(1)</script>', alt: "" }} />,
  ).container.querySelector("iframe")!.getAttribute("srcdoc")!;
  expect(leaked).not.toContain("</style><script>");
  expect(leaked.match(/<\/style>/g)).toHaveLength(1);
});

test("M46: pasting map embed code takes its address; non-https is rejected", () => {
  const code = '<iframe src="https://www.google.com/maps/embed?pb=1&amp;x=2" width="600"></iframe>';
  expect(mapUrl(code)).toBe("https://www.google.com/maps/embed?pb=1&x=2");
  expect(mapUrl("https://www.openstreetmap.org/export/embed.html")).toBe(
    "https://www.openstreetmap.org/export/embed.html",
  );
  for (const bad of ["javascript:alert(1)", "http://harita.x/embed", "/goreli/yol", "", undefined]) {
    expect(mapUrl(bad)).toBeNull();
  }
});

test("M46: the map frame is sandboxed; with a broken address no frame comes out", () => {
  const { container, rerender } = render(<Location hours={[]} mapEmbedUrl="https://maps.x/embed?a=1" />);
  const frame = container.querySelector("iframe")!;
  expect(frame.getAttribute("src")).toBe("https://maps.x/embed?a=1");
  expect(frame.getAttribute("sandbox")).toContain("allow-scripts");
  expect(frame.getAttribute("sandbox")).not.toContain("allow-top-navigation");
  rerender(<Location hours={[]} mapEmbedUrl="javascript:alert(1)" />);
  expect(container.querySelector("iframe")).toBeNull();
});

test("M47: scripts, event attributes and outside links are removed from SVG", () => {
  const dirty =
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" onload="alert(1)">' +
    "<script>alert(2)</script>" +
    '<foreignObject><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject>' +
    '<a href="javascript:alert(3)"><circle r="4" onclick="alert(4)" fill="red"/></a>' +
    '<image href="https://izleyici.x/p.png"/><use xlink:href="#ic"/>' +
    "<style>@import url(https://izleyici.x/a.css); circle{fill:blue}</style>" +
    "</svg>";
  const clean = sanitizeSvg(dirty)!;
  expect(clean).not.toMatch(/script|onload|onclick|foreignObject|javascript:|izleyici\.x|@import/i);
  // Harmless content stays.
  expect(clean).toContain("<circle");
  expect(clean).toContain('fill="red"');
  expect(clean).toContain("#ic");
  expect(clean).toContain("fill:blue");
  expect(sanitizeSvg("<svg><g></svg")).toBeNull();
});

test("M47: a large or broken SVG is not uploaded; a clean SVG is embedded", async () => {
  const large = new File([`<svg xmlns="http://www.w3.org/2000/svg">${" ".repeat(SVG_LIMIT)}</svg>`], "b.svg", {
    type: "image/svg+xml",
  });
  await expect(imageFromFile(large)).rejects.toBeInstanceOf(ImageError);
  const corrupt = new File(["<svg><g>"], "k.svg", { type: "image/svg+xml" });
  await expect(imageFromFile(corrupt)).rejects.toBeInstanceOf(ImageError);

  const good = new File(['<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><rect width="2"/></svg>'], "i.svg", {
    type: "image/svg+xml",
  });
  const { src } = await imageFromFile(good);
  const body = new TextDecoder().decode(Uint8Array.from(atob(src.split(",")[1]), (c) => c.charCodeAt(0)));
  expect(body).toContain("<rect");
  expect(body).not.toContain("onload");
});

test("M42: the anchor id and the JSON file name keep Turkish capitals and accents", () => {
  expect(anchorSlug("ÇAĞRI Merkezi")).toBe("cagri-merkezi");
  expect(anchorSlug("Café")).toBe("cafe");
  // A trailing hyphen stays while typing: so typing "a b" does not give "ab".
  expect(slugWhileTyping("İletişim ")).toBe("iletisim-");
  expect(fileName("İstanbul Kepenk")).toBe("istanbul-kepenk.json");
  expect(fileName("")).toBe("site.json");
});

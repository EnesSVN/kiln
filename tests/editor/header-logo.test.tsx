import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { HeaderCentered } from "@/blocks/Header/HeaderCentered";
import { HeaderMinimal } from "@/blocks/Header/HeaderMinimal";
import { HeaderSplit } from "@/blocks/Header/HeaderSplit";

// M13: the header blocks' logo goes to the home page, not to the top of
// the current page; on a multi-page site the logo leads back home from a
// sub-page.

const headers = { HeaderMinimal, HeaderSplit, HeaderCentered };
const logoUrl = (Block: (typeof headers)[keyof typeof headers], extra: Record<string, unknown> = {}) => {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(<Block id="b1" logo="Kesit" links={[]} {...extra} />);
  return [...container.querySelectorAll("a")].find((a) => a.textContent === "Kesit")?.getAttribute("href");
};

test.each(Object.entries(headers))("M13: the %s logo links to the home page by default", (_, Block) => {
  expect(logoUrl(Block)).toBe("/");
  // An empty address, or one made only of spaces, means the home page too.
  expect(logoUrl(Block, { logoHref: "  " })).toBe("/");
  // The given address is used.
  expect(logoUrl(Block, { logoHref: "/hakkimizda" })).toBe("/hakkimizda");
});

test("M13: the header's id is still rendered, anchor links to it do not break", () => {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(<HeaderMinimal id="b1" logo="Kesit" links={[]} />);
  expect(container.querySelector("header")?.id).toBe("site-header-b1");
});

// Logo image: in all three menu blocks the image replaces (or sits beside) the text.

const logoImage = { src: "/demo/logo.png", alt: "" };

test.each(Object.entries(headers))("logo image: %s shows the image; with no alt text the site name is read", (_, Block) => {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(
    <Block id="b1" logo="Kesit" logoImage={logoImage} logoHeight={48} links={[]} />,
  );
  const images = [...container.querySelectorAll("img")];
  // Menu and mobile panel: both have the logo image.
  expect(images).toHaveLength(2);
  expect(images[0].getAttribute("src")).toBe("/demo/logo.png");
  expect(images[0].getAttribute("alt")).toBe("Kesit");
  expect(images[0].style.height).toBe("min(48px, 16vw)");
  // The text is hidden by default; the link still goes to the home page.
  const link = images[0].closest("a")!;
  expect(link.textContent).toBe("");
  expect(link.getAttribute("href")).toBe("/");
});

test("logo image: if the text is wanted too the image is decorative, the name is read once", () => {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(
    <HeaderMinimal id="b1" logo="Kesit" logoImage={{ src: "/l.png", alt: "Kesit logosu" }} logoText links={[]} />,
  );
  const img = container.querySelector("header a img")!;
  expect(img.getAttribute("alt")).toBe("");
  expect(img.closest("a")!.textContent).toBe("Kesit");
});

test("logo image: the height is clamped; with no image and no text there is no logo at all", () => {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(
    <HeaderSplit id="b1" logo="" logoImage={{ src: "/l.png", alt: "A" }} logoHeight={900} links={[]} />,
  );
  expect((container.querySelector("img") as HTMLImageElement).style.height).toBe("min(160px, 16vw)");
  container.innerHTML = renderToStaticMarkup(<HeaderSplit id="b1" logo="" links={[]} />);
  expect(container.querySelector("header a[href='/']")).toBeNull();
});

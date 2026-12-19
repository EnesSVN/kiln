import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { HeaderCentered } from "@/blocks/Header/HeaderCentered";
import { HeaderMinimal } from "@/blocks/Header/HeaderMinimal";
import { HeaderSplit } from "@/blocks/Header/HeaderSplit";

// M13: Başlık bloklarının logosu bulunulan sayfanın başına değil ana sayfaya
// gidiyor; çok sayfalı sitede alt sayfadan ana sayfaya logoyla dönülebiliyor.

const headers = { HeaderMinimal, HeaderSplit, HeaderCentered };
const logoUrl = (Block: (typeof headers)[keyof typeof headers], extra: Record<string, unknown> = {}) => {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(<Block id="b1" logo="Kesit" links={[]} {...extra} />);
  return [...container.querySelectorAll("a")].find((a) => a.textContent === "Kesit")?.getAttribute("href");
};

test.each(Object.entries(headers))("M13: %s logosu varsayılan olarak ana sayfaya gidiyor", (_, Block) => {
  expect(logoUrl(Block)).toBe("/");
  // Boş ya da boşluktan ibaret adres de ana sayfa demek.
  expect(logoUrl(Block, { logoHref: "  " })).toBe("/");
  // Verilen adres kullanılıyor.
  expect(logoUrl(Block, { logoHref: "/hakkimizda" })).toBe("/hakkimizda");
});

test("M13: başlığın kimliği hâlâ basılıyor, ona verilmiş çapa bağlantıları kırılmıyor", () => {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(<HeaderMinimal id="b1" logo="Kesit" links={[]} />);
  expect(container.querySelector("header")?.id).toBe("kiln-header-b1");
});

// Logo görseli: üç menü bloğunda da yazının yerine (ya da yanında) görsel.

const logoImage = { src: "/demo/logo.png", alt: "" };

test.each(Object.entries(headers))("logo görseli: %s görseli gösteriyor, alt metin yoksa site adı okunuyor", (_, Block) => {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(
    <Block id="b1" logo="Kesit" logoImage={logoImage} logoHeight={48} links={[]} />,
  );
  const images = [...container.querySelectorAll("img")];
  // Menü ve mobil panel: ikisinde de logo görseli.
  expect(images).toHaveLength(2);
  expect(images[0].getAttribute("src")).toBe("/demo/logo.png");
  expect(images[0].getAttribute("alt")).toBe("Kesit");
  expect(images[0].style.height).toBe("48px");
  // Yazı varsayılan olarak gizli; bağlantı yine ana sayfaya.
  const link = images[0].closest("a")!;
  expect(link.textContent).toBe("");
  expect(link.getAttribute("href")).toBe("/");
});

test("logo görseli: yazı da istenirse görsel süs oluyor, ad bir kez okunuyor", () => {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(
    <HeaderMinimal id="b1" logo="Kesit" logoImage={{ src: "/l.png", alt: "Kesit logosu" }} logoText links={[]} />,
  );
  const img = container.querySelector("header a img")!;
  expect(img.getAttribute("alt")).toBe("");
  expect(img.closest("a")!.textContent).toBe("Kesit");
});

test("logo görseli: yükseklik sınırlanıyor, görsel ve yazı yoksa logo hiç çıkmıyor", () => {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(
    <HeaderSplit id="b1" logo="" logoImage={{ src: "/l.png", alt: "A" }} logoHeight={900} links={[]} />,
  );
  expect((container.querySelector("img") as HTMLImageElement).style.height).toBe("160px");
  container.innerHTML = renderToStaticMarkup(<HeaderSplit id="b1" logo="" links={[]} />);
  expect(container.querySelector("header a[href='/']")).toBeNull();
});

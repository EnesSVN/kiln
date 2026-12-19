import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { HeaderCentered } from "@/blocks/Header/HeaderCentered";
import { HeaderMinimal } from "@/blocks/Header/HeaderMinimal";
import { HeaderSplit } from "@/blocks/Header/HeaderSplit";

// M13: Başlık bloklarının logosu bulunulan sayfanın başına değil ana sayfaya
// gidiyor; çok sayfalı sitede alt sayfadan ana sayfaya logoyla dönülebiliyor.

const basliklar = { HeaderMinimal, HeaderSplit, HeaderCentered };
const logoAdresi = (Blok: (typeof basliklar)[keyof typeof basliklar], ek: Record<string, unknown> = {}) => {
  const kap = document.createElement("div");
  kap.innerHTML = renderToStaticMarkup(<Blok id="b1" logo="Kesit" links={[]} {...ek} />);
  return [...kap.querySelectorAll("a")].find((a) => a.textContent === "Kesit")?.getAttribute("href");
};

test.each(Object.entries(basliklar))("M13: %s logosu varsayılan olarak ana sayfaya gidiyor", (_, Blok) => {
  expect(logoAdresi(Blok)).toBe("/");
  // Boş ya da boşluktan ibaret adres de ana sayfa demek.
  expect(logoAdresi(Blok, { logoHref: "  " })).toBe("/");
  // Verilen adres kullanılıyor.
  expect(logoAdresi(Blok, { logoHref: "/hakkimizda" })).toBe("/hakkimizda");
});

test("M13: başlığın kimliği hâlâ basılıyor, ona verilmiş çapa bağlantıları kırılmıyor", () => {
  const kap = document.createElement("div");
  kap.innerHTML = renderToStaticMarkup(<HeaderMinimal id="b1" logo="Kesit" links={[]} />);
  expect(kap.querySelector("header")?.id).toBe("kiln-basi-b1");
});

// Logo görseli: üç menü bloğunda da yazının yerine (ya da yanında) görsel.

const logoGorseli = { src: "/demo/logo.png", alt: "" };

test.each(Object.entries(basliklar))("logo görseli: %s görseli gösteriyor, alt metin yoksa site adı okunuyor", (_, Blok) => {
  const kap = document.createElement("div");
  kap.innerHTML = renderToStaticMarkup(
    <Blok id="b1" logo="Kesit" logoImage={logoGorseli} logoHeight={48} links={[]} />,
  );
  const gorseller = [...kap.querySelectorAll("img")];
  // Menü ve mobil panel: ikisinde de logo görseli.
  expect(gorseller).toHaveLength(2);
  expect(gorseller[0].getAttribute("src")).toBe("/demo/logo.png");
  expect(gorseller[0].getAttribute("alt")).toBe("Kesit");
  expect(gorseller[0].style.height).toBe("48px");
  // Yazı varsayılan olarak gizli; bağlantı yine ana sayfaya.
  const baglanti = gorseller[0].closest("a")!;
  expect(baglanti.textContent).toBe("");
  expect(baglanti.getAttribute("href")).toBe("/");
});

test("logo görseli: yazı da istenirse görsel süs oluyor, ad bir kez okunuyor", () => {
  const kap = document.createElement("div");
  kap.innerHTML = renderToStaticMarkup(
    <HeaderMinimal id="b1" logo="Kesit" logoImage={{ src: "/l.png", alt: "Kesit logosu" }} logoText links={[]} />,
  );
  const img = kap.querySelector("header a img")!;
  expect(img.getAttribute("alt")).toBe("");
  expect(img.closest("a")!.textContent).toBe("Kesit");
});

test("logo görseli: yükseklik sınırlanıyor, görsel ve yazı yoksa logo hiç çıkmıyor", () => {
  const kap = document.createElement("div");
  kap.innerHTML = renderToStaticMarkup(
    <HeaderSplit id="b1" logo="" logoImage={{ src: "/l.png", alt: "A" }} logoHeight={900} links={[]} />,
  );
  expect((kap.querySelector("img") as HTMLImageElement).style.height).toBe("160px");
  kap.innerHTML = renderToStaticMarkup(<HeaderSplit id="b1" logo="" links={[]} />);
  expect(kap.querySelector("header a[href='/']")).toBeNull();
});

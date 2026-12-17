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

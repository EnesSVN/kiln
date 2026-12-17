import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { Location, haritaAdresi } from "@/blocks/Location/Location";
import { Video } from "@/blocks/Video/Video";
import { fileName } from "@/app/edit/edit-utils";
import { slugify as capaSlug, yazarkenSlug } from "@/puck/fields/AnchorField";
import { GorselHatasi, SVG_SINIRI, dosyadanGorsel, svgTemizle } from "@/puck/fields/image-io";

/**
 * Adım 26: blokların ve görsel yüklemenin küçük güvenlik açıkları.
 * Video kapağı, harita adresi ve SVG temizliği.
 */

test("M33: video kapağının sorgu dizeli adresi bozulmuyor, </style> ile dışarı çıkılamıyor", () => {
  const { container } = render(
    <Video url="https://youtu.be/abc12345678" poster={{ src: "https://cdn.x/k.jpg?w=800&h=450", alt: "" }} />,
  );
  const doc = container.querySelector("iframe")!.getAttribute("srcdoc")!;
  // <style> içinde HTML kaçışı çözülmüyor; adres orada olduğu gibi durmalı.
  const stil = doc.slice(doc.indexOf("<style>"), doc.indexOf("</style>"));
  expect(stil).toContain('url("https://cdn.x/k.jpg?w=800&h=450")');

  const kacak = render(
    <Video url="https://youtu.be/abc12345678" poster={{ src: 'x"</style><script>alert(1)</script>', alt: "" }} />,
  ).container.querySelector("iframe")!.getAttribute("srcdoc")!;
  expect(kacak).not.toContain("</style><script>");
  expect(kacak.match(/<\/style>/g)).toHaveLength(1);
});

test("M46: harita yerleştirme kodu yapıştırılınca adresi alınıyor; https olmayan reddediliyor", () => {
  const kod = '<iframe src="https://www.google.com/maps/embed?pb=1&amp;x=2" width="600"></iframe>';
  expect(haritaAdresi(kod)).toBe("https://www.google.com/maps/embed?pb=1&x=2");
  expect(haritaAdresi("https://www.openstreetmap.org/export/embed.html")).toBe(
    "https://www.openstreetmap.org/export/embed.html",
  );
  for (const kotu of ["javascript:alert(1)", "http://harita.x/embed", "/goreli/yol", "", undefined]) {
    expect(haritaAdresi(kotu)).toBeNull();
  }
});

test("M46: harita çerçevesi sandbox'lı; bozuk adreste çerçeve hiç çıkmıyor", () => {
  const { container, rerender } = render(<Location hours={[]} mapEmbedUrl="https://maps.x/embed?a=1" />);
  const cerceve = container.querySelector("iframe")!;
  expect(cerceve.getAttribute("src")).toBe("https://maps.x/embed?a=1");
  expect(cerceve.getAttribute("sandbox")).toContain("allow-scripts");
  expect(cerceve.getAttribute("sandbox")).not.toContain("allow-top-navigation");
  rerender(<Location hours={[]} mapEmbedUrl="javascript:alert(1)" />);
  expect(container.querySelector("iframe")).toBeNull();
});

test("M47: SVG'den betik, olay nitelikleri ve dış bağlantılar siliniyor", () => {
  const kirli =
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" onload="alert(1)">' +
    "<script>alert(2)</script>" +
    '<foreignObject><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject>' +
    '<a href="javascript:alert(3)"><circle r="4" onclick="alert(4)" fill="red"/></a>' +
    '<image href="https://izleyici.x/p.png"/><use xlink:href="#ic"/>' +
    "<style>@import url(https://izleyici.x/a.css); circle{fill:blue}</style>" +
    "</svg>";
  const temiz = svgTemizle(kirli)!;
  expect(temiz).not.toMatch(/script|onload|onclick|foreignObject|javascript:|izleyici\.x|@import/i);
  // Zararsız içerik kalıyor.
  expect(temiz).toContain("<circle");
  expect(temiz).toContain('fill="red"');
  expect(temiz).toContain("#ic");
  expect(temiz).toContain("fill:blue");
  expect(svgTemizle("<svg><g></svg")).toBeNull();
});

test("M47: büyük ya da bozuk SVG yüklenmiyor; temiz SVG gömülüyor", async () => {
  const buyuk = new File([`<svg xmlns="http://www.w3.org/2000/svg">${" ".repeat(SVG_SINIRI)}</svg>`], "b.svg", {
    type: "image/svg+xml",
  });
  await expect(dosyadanGorsel(buyuk)).rejects.toBeInstanceOf(GorselHatasi);
  const bozuk = new File(["<svg><g>"], "k.svg", { type: "image/svg+xml" });
  await expect(dosyadanGorsel(bozuk)).rejects.toBeInstanceOf(GorselHatasi);

  const iyi = new File(['<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><rect width="2"/></svg>'], "i.svg", {
    type: "image/svg+xml",
  });
  const { src } = await dosyadanGorsel(iyi);
  const govde = new TextDecoder().decode(Uint8Array.from(atob(src.split(",")[1]), (c) => c.charCodeAt(0)));
  expect(govde).toContain("<rect");
  expect(govde).not.toContain("onload");
});

test("M42: çapa kimliği ve JSON dosya adı büyük Türkçe harfi ve aksanı koruyor", () => {
  expect(capaSlug("ÇAĞRI Merkezi")).toBe("cagri-merkezi");
  expect(capaSlug("Café")).toBe("cafe");
  // Yazarken sondaki tire kalıyor: "a b" yazmak "ab" olmasın.
  expect(yazarkenSlug("İletişim ")).toBe("iletisim-");
  expect(fileName("İstanbul Kepenk")).toBe("istanbul-kepenk.json");
  expect(fileName("")).toBe("site.json");
});

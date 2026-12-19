import { renderHook } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { useCanvasWarnings } from "@/app/edit/hooks/useCanvasWarnings";
import { BeforeAfter, Booking, Countdown, Newsletter, WhatsApp } from "@/blocks";
import { geriSayimHedefi, kalanSure } from "@/blocks/Countdown/Countdown";
import { bultenAlanAdi } from "@/blocks/Newsletter/Newsletter";
import { whatsappAdresi } from "@/blocks/WhatsApp/WhatsApp";
import { DEMOLAR } from "@/app/edit/edit-utils";
import { parseSite } from "@/lib/schema";
import type { Site, SiteNode } from "@/lib/types";

/* ------------------------------------------------------------ WhatsApp */

test("WhatsApp: numara ülke koduyla wa.me adresine dönüşüyor", () => {
  expect(whatsappAdresi("+90 532 000 00 00", "")).toBe("https://wa.me/905320000000");
  expect(whatsappAdresi("0090 (532) 000-00-00", "")).toBe("https://wa.me/905320000000");
  expect(whatsappAdresi("+90 532 000 00 00", "Merhaba & selam?")).toBe(
    "https://wa.me/905320000000?text=Merhaba%20%26%20selam%3F",
  );
});

test("WhatsApp: yerel biçim, kısa ya da boş numara geçersiz; düğme basılmıyor", () => {
  for (const n of ["0532 000 00 00", "532", "", "+90 532 000 00 00 00 00 00"]) {
    expect(whatsappAdresi(n, ""), n).toBeNull();
  }
  expect(renderToStaticMarkup(<WhatsApp number="0532 000 00 00" />)).toBe("");
});

test("WhatsApp: yazısız düğmede ekran okuyucu etiketi sitenin dilinde; yeni sekmede açılıyor", () => {
  const html = renderToStaticMarkup(<WhatsApp number="+90 532 000 00 00" lang="tr" />);
  expect(html).toContain('aria-label="WhatsApp&#x27;tan yazın"');
  expect(html).toContain('rel="noopener noreferrer"');
  expect(html).toContain("right-4");
  const yazili = renderToStaticMarkup(<WhatsApp number="+90 532 000 00 00" label="Yazın" position="left" />);
  // Telefonda yazı gizleniyor, yalnızca simge kalıyor: adı aria-label taşıyor.
  expect(yazili).toContain('aria-label="Yazın"');
  expect(yazili).toContain("hidden sm:inline");
  expect(yazili).toContain("left-4");
});

/* ---------------------------------------------------------- Bülten */

test("Bülten: form adresi yoksa form basılmıyor, başlık basılıyor", () => {
  const html = renderToStaticMarkup(<Newsletter title="Haberler" formAction="" />);
  expect(html).toContain("Haberler");
  expect(html).not.toContain("<form");
});

test("Bülten: form servise düz POST atıyor, alan adı süzülüyor, etiket görünmez değil", () => {
  const html = renderToStaticMarkup(
    <Newsletter formAction="https://bulten.example.com/a" fieldName={'x" onfocus="y'} lang="tr" />,
  );
  expect(html).toContain('action="https://bulten.example.com/a"');
  expect(html).toContain('method="post"');
  expect(html).toContain('name="email"');
  expect(html).toContain('type="email"');
  expect(html).toContain("required");
  expect(html).toContain("E-posta");
  expect(html).toContain("Abone ol");
  expect(bultenAlanAdi("EMAIL")).toBe("EMAIL");
  expect(bultenAlanAdi("fields[email]")).toBe("fields[email]");
  expect(bultenAlanAdi("")).toBe("email");
});

/* --------------------------------------------------------- Geri sayım */

test("Geri sayım: hedef an yazılan yerin UTC farkıyla hesaplanıyor", () => {
  expect(geriSayimHedefi("2027-03-06", "10:00", "+03:00")).toBe(Date.UTC(2027, 2, 6, 7, 0));
  expect(geriSayimHedefi("2027-03-06", "", "")).toBe(Date.UTC(2027, 2, 6));
  expect(geriSayimHedefi("2027-03-06", "10:00", "-05:30")).toBe(Date.UTC(2027, 2, 6, 15, 30));
});

test("Geri sayım: takvimde olmayan gün, bozuk saat ya da fark geçersiz", () => {
  for (const [g, s, f] of [
    ["2027-02-30", "", ""],
    ["2027-13-01", "", ""],
    ["06.03.2027", "", ""],
    ["2027-03-06", "25:00", ""],
    ["2027-03-06", "10:00", "+3"],
  ]) {
    expect(geriSayimHedefi(g, s, f), `${g} ${s} ${f}`).toBeNull();
  }
});

test("Geri sayım: kalan süre gün/saat/dakika/saniye; geçmişte sıfır", () => {
  const simdi = Date.UTC(2027, 0, 1);
  expect(kalanSure(simdi + ((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000, simdi)).toEqual({
    gun: 2,
    saat: 3,
    dakika: 4,
    saniye: 5,
  });
  expect(kalanSure(simdi - 1000, simdi)).toEqual({ gun: 0, saat: 0, dakika: 0, saniye: 0 });
});

test("Geri sayım: yazılı tarih hedefin kendi saatinde; geçmiş tarihte bitiş metni açık", () => {
  const ileri = renderToStaticMarkup(
    <Countdown title="Açılış" date="2099-03-06" time="19:00" offset="+03:00" endedText="Açıldık" lang="tr" />,
  );
  expect(ileri).toContain("6 Mart 2099");
  expect(ileri).toContain("19:00");
  // Makine için an UTC'de: 19:00 +03:00 = 16:00Z.
  expect(ileri).toMatch(/datetime="2099-03-06T16:00:00.000Z"/i);
  expect(ileri).toMatch(/<p[^>]*hidden=""[^>]*>Açıldık<\/p>/);
  const gecmis = renderToStaticMarkup(<Countdown date="2001-01-01" endedText="Bitti" lang="tr" />);
  expect(gecmis).toMatch(/<p(?![^>]*hidden)[^>]*>Bitti<\/p>/);
  // Geçersiz tarihte sayaç ve script yok.
  const bozuk = renderToStaticMarkup(<Countdown title="Açılış" date="2027-02-30" />);
  expect(bozuk).toContain("Açılış");
  expect(bozuk).not.toContain("<script");
});

/* ----------------------------------------------------- Önce-sonra, randevu */

test("Önce-sonra: iki görsel, alt metinleri ve klavyeyle kullanılan kaydırıcı", () => {
  const html = renderToStaticMarkup(
    <BeforeAfter
      before={{ src: "/a.svg", alt: "Boş bahçe" }}
      after={{ src: "/b.svg", alt: "Kurulmuş masa" }}
      start={140}
      lang="tr"
    />,
  );
  expect(html).toContain('alt="Boş bahçe"');
  expect(html).toContain('alt="Kurulmuş masa"');
  expect(html).toContain('type="range"');
  expect(html).toContain('aria-label="Önce ve sonrayı karşılaştırmak için kaydırın"');
  // Ayracın yeri 0-100'e sıkıştırılıyor.
  expect(html).toContain("--konum:100%");
  expect(html).toContain(">Önce<");
  expect(html).toContain(">Sonra<");
});

test("Randevu: adres boşsa düğme yok, bilgiler tanım listesinde", () => {
  const props = {
    title: "Gezi",
    details: [{ label: "Süre", value: "30 dakika" }],
    button: { label: "Gün seç", href: "" },
  };
  const bos = renderToStaticMarkup(<Booking {...props} />);
  expect(bos).toContain("<dt");
  expect(bos).toContain("30 dakika");
  expect(bos).not.toContain("Gün seç");
  const dolu = renderToStaticMarkup(<Booking {...props} button={{ label: "Gün seç", href: "https://randevu.example.com" }} />);
  expect(dolu).toContain('href="https://randevu.example.com"');
});

/* ------------------------------------------------------ Editör uyarısı */

function siteBloklu(nodes: SiteNode[]): Site {
  const site = parseSite(DEMOLAR.kepenk);
  return { ...site, pages: [{ ...site.pages[0], nodes }] };
}

test("eksik ayarlı bloklar uyarılıyor; kapatılınca aynı sorun gizli kalıyor", () => {
  const eksik: SiteNode[] = [
    { id: "b1", type: "Newsletter", props: { title: "Bülten", formAction: "" } },
    { id: "w1", type: "WhatsApp", props: { number: "0532 000 00 00" } },
    { id: "g1", type: "Countdown", props: { title: "Açılış", date: "2027-02-30" } },
    { id: "g2", type: "Countdown", props: { title: "Doğru", date: "2027-03-01" } },
    { id: "w2", type: "WhatsApp", props: { number: "+90 532 000 00 00" } },
  ];
  const { result, rerender } = renderHook(({ site }) => useCanvasWarnings(site, ""), {
    initialProps: { site: siteBloklu(eksik) },
  });
  expect(result.current.eksikBloklar).toEqual([
    { ad: "Bülten", neden: "newsletter" },
    { ad: "w1", neden: "whatsapp" },
    { ad: "Açılış", neden: "countdown" },
  ]);
  result.current.kapatEksik();
  rerender({ site: siteBloklu(eksik) });
  expect(result.current.eksikBloklar).toEqual([]);
  rerender({ site: siteBloklu(eksik.slice(0, 2)) });
  expect(result.current.eksikBloklar).toHaveLength(2);
});

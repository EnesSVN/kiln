import { renderHook } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { useCanvasWarnings } from "@/app/edit/hooks/useCanvasWarnings";
import { BeforeAfter, Booking, Countdown, Newsletter, WhatsApp } from "@/blocks";
import { countdownTarget, timeLeft } from "@/blocks/Countdown/Countdown";
import { newsletterFieldName } from "@/blocks/Newsletter/Newsletter";
import { whatsappUrl } from "@/blocks/WhatsApp/WhatsApp";
import { DEMOS } from "@/app/edit/edit-utils";
import { parseSite } from "@/lib/schema";
import type { Site, SiteNode } from "@/lib/types";

/* ------------------------------------------------------------ WhatsApp */

test("WhatsApp: numara ülke koduyla wa.me adresine dönüşüyor", () => {
  expect(whatsappUrl("+90 532 000 00 00", "")).toBe("https://wa.me/905320000000");
  expect(whatsappUrl("0090 (532) 000-00-00", "")).toBe("https://wa.me/905320000000");
  expect(whatsappUrl("+90 532 000 00 00", "Merhaba & selam?")).toBe(
    "https://wa.me/905320000000?text=Merhaba%20%26%20selam%3F",
  );
});

test("WhatsApp: yerel biçim, kısa ya da boş numara geçersiz; düğme basılmıyor", () => {
  for (const n of ["0532 000 00 00", "532", "", "+90 532 000 00 00 00 00 00"]) {
    expect(whatsappUrl(n, ""), n).toBeNull();
  }
  expect(renderToStaticMarkup(<WhatsApp number="0532 000 00 00" />)).toBe("");
});

test("WhatsApp: yazısız düğmede ekran okuyucu etiketi sitenin dilinde; yeni sekmede açılıyor", () => {
  const html = renderToStaticMarkup(<WhatsApp number="+90 532 000 00 00" lang="tr" />);
  expect(html).toContain('aria-label="WhatsApp&#x27;tan yazın"');
  expect(html).toContain('rel="noopener noreferrer"');
  expect(html).toContain("right-4");
  const withLabel = renderToStaticMarkup(<WhatsApp number="+90 532 000 00 00" label="Yazın" position="left" />);
  // On a phone the text is hidden and only the icon remains: aria-label carries its name.
  expect(withLabel).toContain('aria-label="Yazın"');
  expect(withLabel).toContain("hidden sm:inline");
  expect(withLabel).toContain("left-4");
});

/* ---------------------------------------------------------- Newsletter */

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
  expect(newsletterFieldName("EMAIL")).toBe("EMAIL");
  expect(newsletterFieldName("fields[email]")).toBe("fields[email]");
  expect(newsletterFieldName("")).toBe("email");
});

/* --------------------------------------------------------- Countdown */

test("Geri sayım: hedef an yazılan yerin UTC farkıyla hesaplanıyor", () => {
  expect(countdownTarget("2027-03-06", "10:00", "+03:00")).toBe(Date.UTC(2027, 2, 6, 7, 0));
  expect(countdownTarget("2027-03-06", "", "")).toBe(Date.UTC(2027, 2, 6));
  expect(countdownTarget("2027-03-06", "10:00", "-05:30")).toBe(Date.UTC(2027, 2, 6, 15, 30));
});

test("Geri sayım: takvimde olmayan gün, bozuk saat ya da fark geçersiz", () => {
  for (const [g, s, f] of [
    ["2027-02-30", "", ""],
    ["2027-13-01", "", ""],
    ["06.03.2027", "", ""],
    ["2027-03-06", "25:00", ""],
    ["2027-03-06", "10:00", "+3"],
  ]) {
    expect(countdownTarget(g, s, f), `${g} ${s} ${f}`).toBeNull();
  }
});

test("Geri sayım: kalan süre gün/saat/dakika/saniye; geçmişte sıfır", () => {
  const now = Date.UTC(2027, 0, 1);
  expect(timeLeft(now + ((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000, now)).toEqual({
    day: 2,
    hours: 3,
    minutes: 4,
    seconds: 5,
  });
  expect(timeLeft(now - 1000, now)).toEqual({ day: 0, hours: 0, minutes: 0, seconds: 0 });
});

test("Geri sayım: yazılı tarih hedefin kendi saatinde; geçmiş tarihte bitiş metni açık", () => {
  const forward = renderToStaticMarkup(
    <Countdown title="Açılış" date="2099-03-06" time="19:00" offset="+03:00" endedText="Açıldık" lang="tr" />,
  );
  expect(forward).toContain("6 Mart 2099");
  expect(forward).toContain("19:00");
  // The moment for machines is in UTC: 19:00 +03:00 = 16:00Z.
  expect(forward).toMatch(/datetime="2099-03-06T16:00:00.000Z"/i);
  expect(forward).toMatch(/<p[^>]*hidden=""[^>]*>Açıldık<\/p>/);
  const history = renderToStaticMarkup(<Countdown date="2001-01-01" endedText="Bitti" lang="tr" />);
  expect(history).toMatch(/<p(?![^>]*hidden)[^>]*>Bitti<\/p>/);
  // With an invalid date there is no counter and no script.
  const corrupt = renderToStaticMarkup(<Countdown title="Açılış" date="2027-02-30" />);
  expect(corrupt).toContain("Açılış");
  expect(corrupt).not.toContain("<script");
});

/* ----------------------------------------------------- Before-after, booking */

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
  // The divider's position is clamped to 0-100.
  expect(html).toContain("--split:100%");
  expect(html).toContain(">Önce<");
  expect(html).toContain(">Sonra<");
});

test("Randevu: adres boşsa düğme yok, bilgiler tanım listesinde", () => {
  const props = {
    title: "Gezi",
    details: [{ label: "Süre", value: "30 dakika" }],
    button: { label: "Gün seç", href: "" },
  };
  const empty = renderToStaticMarkup(<Booking {...props} />);
  expect(empty).toContain("<dt");
  expect(empty).toContain("30 dakika");
  expect(empty).not.toContain("Gün seç");
  const filled = renderToStaticMarkup(<Booking {...props} button={{ label: "Gün seç", href: "https://randevu.example.com" }} />);
  expect(filled).toContain('href="https://randevu.example.com"');
});

/* ------------------------------------------------------ Editor warning */

function siteWithBlocks(nodes: SiteNode[]): Site {
  const site = parseSite(DEMOS.kepenk);
  return { ...site, pages: [{ ...site.pages[0], nodes }] };
}

test("eksik ayarlı bloklar uyarılıyor; kapatılınca aynı sorun gizli kalıyor", () => {
  const missing: SiteNode[] = [
    { id: "b1", type: "Newsletter", props: { title: "Bülten", formAction: "" } },
    { id: "w1", type: "WhatsApp", props: { number: "0532 000 00 00" } },
    { id: "g1", type: "Countdown", props: { title: "Açılış", date: "2027-02-30" } },
    { id: "g2", type: "Countdown", props: { title: "Doğru", date: "2027-03-01" } },
    { id: "w2", type: "WhatsApp", props: { number: "+90 532 000 00 00" } },
  ];
  const { result, rerender } = renderHook(({ site }) => useCanvasWarnings(site, ""), {
    initialProps: { site: siteWithBlocks(missing) },
  });
  expect(result.current.incompleteBlocks).toEqual([
    { name: "Bülten", reason: "newsletter" },
    { name: "w1", reason: "whatsapp" },
    { name: "Açılış", reason: "countdown" },
  ]);
  result.current.dismissIncomplete();
  rerender({ site: siteWithBlocks(missing) });
  expect(result.current.incompleteBlocks).toEqual([]);
  rerender({ site: siteWithBlocks(missing.slice(0, 2)) });
  expect(result.current.incompleteBlocks).toHaveLength(2);
});

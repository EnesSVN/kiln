import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { blocks } from "@/blocks";
import type { Animation, PostSummary } from "@/lib/types";
import { createPuckConfig } from "@/puck/config";

/*
  Liste blokları (staggerProps kullananlar) her tetikte öğelerini açabilmeli.
  Yayındaki CSS `.js [data-anim]` ile her animasyonlu öğeyi gizliyor; açan iki
  yol var: öğenin kendi data-trigger="load" animasyonu ya da data-trigger="scroll"
  taşıyan bir atanın data-visible'ı. İkisi de yoksa öğe hiç görünmez.
*/
const LISTE_BLOKLARI = [
  "Gallery",
  "Team",
  "Pricing",
  "Steps",
  "FAQ",
  "Stats",
  "Services",
  "Testimonials",
  "BlogList",
  "Features",
  "LogoStrip",
  "PriceList",
];

const YAZILAR: PostSummary[] = [
  { slug: "a", href: "/a", title: "Birinci yazı", date: "2026-03-14" },
  { slug: "b", href: "/b", title: "İkinci yazı", date: "2026-02-01" },
];

const config = createPuckConfig("tr", "tr");

function cizim(tip: string, trigger: Animation["trigger"]) {
  const Blok = blocks[tip];
  const animation: Animation = {
    type: "slide-up",
    duration: 500,
    delay: 0,
    trigger,
    once: true,
    splitBy: "none",
    stagger: 60,
  };
  const props = { ...(config.components[tip]?.defaultProps ?? {}), animation };
  const html = renderToStaticMarkup(<Blok id="b1" {...props} posts={YAZILAR} lang="tr" />);
  const kap = document.createElement("div");
  kap.innerHTML = html;
  return kap;
}

for (const tip of LISTE_BLOKLARI) {
  test(`${tip}: "Sayfa açılınca" tetiğinde her öğe kendi animasyonuyla açılıyor`, () => {
    const kap = cizim(tip, "load");
    const ogeler = [...kap.querySelectorAll("[data-anim]")];
    expect(ogeler.length, "animasyonlu öğe yok").toBeGreaterThan(1);
    for (const el of ogeler) expect(el.getAttribute("data-trigger"), el.outerHTML.slice(0, 80)).toBe("load");
  });

  test(`${tip}: kaydırma tetiğinde öğeler üstteki gözlenen kaba bağlı`, () => {
    const kap = cizim(tip, "scroll");
    for (const el of kap.querySelectorAll("[data-anim]")) {
      expect(el.closest("[data-trigger='scroll']"), el.outerHTML.slice(0, 80)).not.toBeNull();
    }
  });
}

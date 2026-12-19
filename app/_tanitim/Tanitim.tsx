import "./tanitim.css";
import { geist, geistMono } from "./font";
import { ADRES, DEPO, METIN, type Dil, type Metin } from "./metin";

/**
 * Kiln'in tanıtım sayfası — / (İngilizce) ve /tr (Türkçe).
 *
 * Eskiden data/landing.json'dan Kiln'in kendi bloklarıyla çiziliyordu.
 * Ürünü anlatmak için gereken koyu ızgara, kod pencereleri ve kutulu
 * özellik düzeni blok kütüphanesinin işi değil; tanıtım sayfası artık elle
 * yazılmış bileşenler. Blokların kanıtı "Örnekler" bölümündeki sitelerde:
 * onlar yalnızca bloklardan oluşuyor.
 *
 * İstemci bileşeni yok (kök kurallar, madde 6). Sekmeler ve mobil menü
 * CSS ile çalışıyor.
 */
export function Tanitim({ dil }: { dil: Dil }) {
  const m = METIN[dil];
  return (
    <div
      lang={dil}
      className={`tn ${geist.variable} ${geistMono.variable} min-h-screen overflow-x-clip`}
    >
      {/* Sayfanın kenar kaydırmasında beyaz zemin görünmesin. */}
      <style>{"html,body{background:#0a0a0a}"}</style>
      <UstMenu m={m} dil={dil} />
      <main>
        <Hero m={m} dil={dil} />
        <Sayilar m={m} />
        <NasilCalisir m={m} dil={dil} />
        <Cikti m={m} />
        <Ozellikler m={m} />
        <Ornekler m={m} />
        <Dogrulama m={m} />
        <Sorular m={m} />
        <SonCagri m={m} />
      </main>
      <Alt m={m} dil={dil} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */

export function KilnLogo({ className = "" }: { className?: string }) {
  // Fırın ağzı: yuvarlatılmış kare, içinde kemer. Gradyan kimliği sayfada
  // tek, logo iki kez çizilse de aynı tanımı kullanıyor.
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="tn-logo-ates" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fb923c" />
          <stop offset="0.55" stopColor="#f43f5e" />
          <stop offset="1" stopColor="#d946ef" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="30" height="30" rx="8" fill="url(#tn-logo-ates)" />
      <path d="M9.5 24V15.5a6.5 6.5 0 0 1 13 0V24" fill="none" stroke="#0a0a0a" strokeWidth="3" strokeLinecap="round" />
      <path d="M13.5 24v-5a2.5 2.5 0 0 1 5 0v5" fill="#0a0a0a" />
    </svg>
  );
}

function GitHubIkon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true" fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

function Ok({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */

function UstMenu({ m, dil }: { m: Metin; dil: Dil }) {
  const oteki: Dil = dil === "en" ? "tr" : "en";
  const baglantilar = [
    { href: "#how", label: m.nav.how },
    { href: "#features", label: m.nav.features },
    { href: "#examples", label: m.nav.examples },
    { href: `${DEPO}/tree/main/docs`, label: m.nav.docs },
  ];
  return (
    <header className="sticky top-0 z-50 border-b border-[var(--tn-line)] bg-[#0a0a0a]/75 backdrop-blur-md">
      <div className="tn-kap flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <a href={ADRES[dil]} className="flex items-center gap-2.5 text-[17px] font-semibold tracking-tight">
            <KilnLogo className="h-7 w-7" />
            Kiln
          </a>
          <nav className="hidden items-center gap-6 text-[14px] text-[var(--tn-muted)] md:flex">
            {baglantilar.map((b) => (
              <a key={b.href} href={b.href} className="transition-colors hover:text-[var(--tn-fg)]">
                {b.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={ADRES[oteki]}
            hrefLang={oteki}
            lang={oteki}
            title={m.nav.dilEtiketi}
            aria-label={m.nav.dilEtiketi}
            className="tn-mono flex h-[34px] items-center rounded-full border border-[var(--tn-line-2)] px-3 text-[12px] text-[var(--tn-muted)] transition-colors hover:text-[var(--tn-fg)]"
          >
            {m.nav.dilKisa}
          </a>
          <a
            href={DEPO}
            aria-label="GitHub"
            className="hidden h-[34px] w-[34px] items-center justify-center rounded-full text-[var(--tn-muted)] transition-colors hover:text-[var(--tn-fg)] sm:flex"
          >
            <GitHubIkon className="h-[18px] w-[18px]" />
          </a>
          <a href="/edit" className="tn-dugme tn-dugme-ana tn-dugme-kucuk">
            {m.nav.open}
          </a>

          {/* Telefonda bölüm bağlantıları açılır menüde. */}
          <details className="tn-menu relative md:hidden">
            <summary
              aria-label={m.nav.menu}
              className="flex h-[34px] w-[34px] items-center justify-center rounded-full border border-[var(--tn-line-2)]"
            >
              <svg viewBox="0 0 16 16" className="tn-menu-ac h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                <path d="M2.5 5h11M2.5 11h11" />
              </svg>
              <svg viewBox="0 0 16 16" className="tn-menu-kapa h-4 w-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </summary>
            <nav className="absolute right-0 top-[calc(100%+10px)] w-56 rounded-xl border border-[var(--tn-line-2)] bg-[#111] p-2 shadow-2xl">
              {[...baglantilar, { href: DEPO, label: "GitHub" }].map((b) => (
                <a
                  key={b.href}
                  href={b.href}
                  className="block rounded-lg px-3 py-2.5 text-[15px] text-[var(--tn-muted)] hover:bg-white/5 hover:text-[var(--tn-fg)]"
                >
                  {b.label}
                </a>
              ))}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}

/* -------------------------------------------------------------------------- */

function Hero({ m, dil }: { m: Metin; dil: Dil }) {
  return (
    <section className="relative isolate pt-16 md:pt-24">
      <div aria-hidden="true" className="tn-izgara absolute inset-x-0 top-0 -z-10 h-[720px]" />
      <div aria-hidden="true" className="tn-parilti absolute left-1/2 top-[380px] -z-10 h-[260px] w-[min(900px,90vw)] -translate-x-1/2" />

      <div className="tn-kap flex flex-col items-center text-center">
        <a
          href={DEPO}
          className="tn-gelis inline-flex items-center gap-2 rounded-full border border-[var(--tn-line-2)] bg-white/[0.03] py-1.5 pl-2 pr-3.5 text-[13px] text-[var(--tn-muted)] transition-colors hover:text-[var(--tn-fg)]"
        >
          <span className="tn-ates h-1.5 w-1.5 rounded-full" />
          {m.hero.eyebrow}
          <Ok className="h-3.5 w-3.5" />
        </a>

        <h1 className="tn-gelis tn-gecik-1 mt-7 max-w-[18ch] text-[44px] font-semibold leading-[1.02] tracking-[-0.045em] sm:text-[64px] lg:text-[80px]">
          <span className="tn-gri-metin sm:block">{m.hero.title1}</span>{" "}
          <span className="tn-ates-metin sm:block">{m.hero.title2}</span>
        </h1>

        <p className="tn-gelis tn-gecik-2 mt-6 max-w-[58ch] text-[17px] leading-[1.6] text-[var(--tn-muted)] md:text-[19px]">
          {m.hero.lead}
        </p>

        <div className="tn-gelis tn-gecik-3 mt-9 flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center">
          <a href="/edit" className="tn-dugme tn-dugme-ana">
            {m.hero.primary}
            <Ok className="h-4 w-4" />
          </a>
          <a href={DEPO} className="tn-dugme tn-dugme-ikinci">
            <GitHubIkon className="h-4 w-4" />
            {m.hero.secondary}
          </a>
        </div>
        <p className="tn-gelis tn-gecik-3 mt-4 text-[13px] text-[var(--tn-dim)]">{m.hero.note}</p>
      </div>

      {/* Ürünün kendisi: gerçek editör ekranı. */}
      <div className="tn-kap tn-gelis tn-gecik-3 mt-14 md:mt-20">
        <div className="tn-pencere">
          <div className="tn-pencere-ust">
            <span className="flex gap-1.5">
              <span className="tn-nokta" />
              <span className="tn-nokta" />
              <span className="tn-nokta" />
            </span>
            <span className="tn-mono mx-auto max-w-[60%] truncate rounded-md bg-white/[0.04] px-3 py-1 text-[12px] text-[var(--tn-dim)]">
              kiln · /edit
            </span>
            <span className="w-[42px]" />
          </div>
          <img
            src={`/tanitim/editor-${dil}.jpg`}
            alt={m.hero.shotAlt}
            width={2880}
            height={1800}
            fetchPriority="high"
            decoding="async"
            className="block h-auto w-full"
          />
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

function Sayilar({ m }: { m: Metin }) {
  return (
    <section className="tn-kap mt-16 md:mt-24">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-[var(--tn-line)] bg-[var(--tn-line)] md:grid-cols-4">
        {m.stats.map((s) => (
          <div key={s.label} className="flex flex-col gap-2 bg-[var(--tn-bg)] p-5 md:p-7">
            <dt className="order-2 text-[13px] leading-snug text-[var(--tn-muted)] md:text-[14px]">{s.label}</dt>
            <dd className="order-1 text-[32px] font-semibold tracking-[-0.03em] md:text-[40px]">{s.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

function BolumBasi({ kicker, title, lead, id }: { kicker: string; title: string; lead?: string; id?: string }) {
  return (
    <div className="flex max-w-[720px] flex-col items-start gap-4">
      <p className="tn-kicker">{kicker}</p>
      <h2 id={id} className="tn-gri-metin text-balance text-[32px] font-semibold leading-[1.08] tracking-[-0.035em] md:text-[48px]">
        {title}
      </h2>
      {lead ? <p className="max-w-[60ch] text-[16px] leading-[1.65] text-[var(--tn-muted)] md:text-[18px]">{lead}</p> : null}
    </div>
  );
}

/**
 * Ekran görüntüsünden bir parça. `x` ve `y` görselin kendi boyunun yüzdesi
 * (sol üst köşe), `buyutme` görselin kutuya göre genişliği. Aynı dosyayı
 * birkaç yerde kullanmak ayrı kırpılmış dosyalar tutmaktan ucuz.
 */
function Kirpik({ src, alt, x, y, buyutme }: { src: string; alt: string; x: number; y: number; buyutme: number }) {
  return (
    <div className="relative aspect-[4/3] overflow-hidden bg-white">
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        width={2880}
        height={1800}
        className="absolute left-0 top-0 h-auto max-w-none"
        style={{ width: `${buyutme * 100}%`, transform: `translate(-${x}%, -${y}%)` }}
      />
    </div>
  );
}

function NasilCalisir({ m, dil }: { m: Metin; dil: Dil }) {
  const [blok, tema, indir] = m.how.steps;
  return (
    <section id="how" className="tn-kap scroll-mt-24 pt-24 md:pt-36">
      <BolumBasi kicker={m.how.kicker} title={m.how.title} />

      <ol className="mt-12 grid gap-4 md:mt-16 md:grid-cols-3">
        <AdimKarti no={1} baslik={blok.title} metin={blok.text}>
          <Kirpik src={`/tanitim/editor-${dil}.jpg`} alt="" x={4.6} y={6} buyutme={4.9} />
        </AdimKarti>
        <AdimKarti no={2} baslik={tema.title} metin={tema.text}>
          <Kirpik src={`/tanitim/tema-${dil}.jpg`} alt="" x={72.2} y={7} buyutme={3.6} />
        </AdimKarti>
        <AdimKarti no={3} baslik={indir.title} metin={indir.text}>
          <Terminal
            satirlar={[
              { t: "$ unzip talas-atolye.zip", c: "text-[var(--tn-muted)]" },
              { t: "$ cd talas-atolye", c: "text-[var(--tn-muted)]" },
              { t: "$ npm i && npm run dev", c: "text-[var(--tn-fg)]" },
              { t: "" },
              { t: "  ▲ Next.js 16", c: "text-[var(--tn-fg)]" },
              { t: "  - Local: http://localhost:3000", c: "text-[var(--tn-dim)]" },
              { t: " ✓ Ready", c: "text-emerald-400" },
            ]}
          />
        </AdimKarti>
      </ol>

      <AkisSemasi m={m} />
    </section>
  );
}

function AdimKarti({ no, baslik, metin, children }: { no: number; baslik: string; metin: string; children: React.ReactNode }) {
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border border-[var(--tn-line)] bg-[var(--tn-card)]">
      <div className="border-b border-[var(--tn-line)]">{children}</div>
      <div className="flex flex-col gap-2 p-6">
        <p className="tn-mono text-[12px] text-[var(--tn-dim)]">0{no}</p>
        <h3 className="text-[18px] font-semibold tracking-[-0.01em]">{baslik}</h3>
        <p className="text-[15px] leading-[1.6] text-[var(--tn-muted)]">{metin}</p>
      </div>
    </li>
  );
}

function Terminal({ satirlar }: { satirlar: { t: string; c?: string }[] }) {
  return (
    <div className="tn-mono flex aspect-[4/3] flex-col justify-center gap-1.5 bg-[#0d0d0d] px-5 text-[12px] leading-[1.5] sm:text-[13px]">
      {satirlar.map((s, i) => (
        <p key={i} className={`whitespace-pre-wrap break-words ${s.c ?? ""}`}>
          {s.t || "\u00a0"}
        </p>
      ))}
    </div>
  );
}

/**
 * Editörden zip'e giden yol. Kutular HTML, aralarındaki çizgilerde CSS ile
 * akan bir ışık var; telefonda şema dikey.
 */
function AkisSemasi({ m }: { m: Metin }) {
  const ikonlar = [
    // Editör: tuval ve bloklar
    <svg key="e" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 8h18M8 8v12" />
    </svg>,
    // site.json
    <svg key="j" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <path d="M8 4c-2 0-2 1.5-2 3s0 3-2 5c2 2 2 3.5 2 5s0 3 2 3M16 4c2 0 2 1.5 2 3s0 3 2 5c-2 2-2 3.5-2 5s0 3-2 3" />
    </svg>,
    // Dışa aktarma: kutu
    <svg key="x" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
      <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
    </svg>,
  ];
  return (
    <div className="mt-20 rounded-2xl border border-[var(--tn-line)] bg-[linear-gradient(180deg,#111,#0b0b0b)] p-6 md:mt-24 md:p-10">
      <h3 className="text-[15px] font-medium text-[var(--tn-muted)]">{m.how.flowTitle}</h3>
      <div className="mt-8 flex flex-col items-stretch md:flex-row md:items-center">
        {m.how.flow.map((d, i) => (
          <div key={d.title} className="flex flex-col items-stretch md:flex-1 md:flex-row md:items-center">
            <div className="flex gap-4 rounded-xl border border-[var(--tn-line-2)] bg-[var(--tn-bg)] p-4 md:flex-1 md:flex-col md:gap-3 md:p-5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--tn-line-2)] text-[var(--tn-fg)]">
                {ikonlar[i]}
              </span>
              <span className="flex flex-col gap-1">
                <span className="tn-mono text-[14px] text-[var(--tn-fg)]">{d.title}</span>
                <span className="text-[13px] leading-[1.5] text-[var(--tn-muted)]">{d.text}</span>
              </span>
            </div>
            <span aria-hidden="true" className="tn-hat mx-auto h-8 w-px md:mx-0 md:h-px md:w-10 lg:w-14" />
          </div>
        ))}
        <div className="flex flex-row gap-3 md:w-[150px] md:flex-col">
          {m.how.targets.map((h) => (
            <span
              key={h}
              className="tn-mono flex flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--tn-line-2)] bg-[var(--tn-bg)] px-4 py-3 text-[14px]"
            >
              <span className="tn-ates h-1.5 w-1.5 rounded-full" />
              {h}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

const NEXT_KOD = `import type { Metadata } from "next";
import { Render } from "@/lib/render";
import {
  pageBySlug,
  pageLang,
  pageMetadata,
} from "@/app/content";

const home = pageBySlug("")!;

export const metadata: Metadata = pageMetadata(home);

export default function Page() {
  return (
    <Render nodes={home.nodes} lang={pageLang(home)} />
  );
}`;

const ASTRO_KOD = `---
import Blocks from "@/src/components/Blocks.astro";
import Layout from "@/src/layouts/Layout.astro";
import {
  pageBySlug,
  pageLang,
  pageSeo,
} from "@/src/content";

const home = pageBySlug("")!;
---

<Layout seo={pageSeo(home)}>
  <Blocks nodes={home.nodes} lang={pageLang(home)} />
</Layout>`;

/** Dosya ağacı satırı: [girinti, ad, etkin mi] */
type Dal = [number, string, boolean?];

const NEXT_AGAC: Dal[] = [
  [0, "app/"],
  [1, "layout.tsx"],
  [1, "page.tsx", true],
  [1, "sitemap.ts"],
  [1, "opengraph-image.tsx"],
  [0, "blocks/"],
  [1, "Hero/HeroFull.tsx"],
  [1, "Services/Services.tsx"],
  [1, "Gallery/Gallery.tsx"],
  [1, "FAQ/FAQ.tsx"],
  [0, "content/site.json"],
  [0, "lib/render.tsx"],
  [0, "public/images/"],
  [0, "package.json"],
];

const ASTRO_AGAC: Dal[] = [
  [0, "src/"],
  [1, "pages/index.astro", true],
  [1, "pages/[slug].astro"],
  [1, "pages/sitemap.xml.ts"],
  [1, "components/Blocks.astro"],
  [0, "blocks/"],
  [1, "Hero/HeroFull.tsx"],
  [1, "Services/Services.tsx"],
  [1, "Gallery/Gallery.tsx"],
  [1, "FAQ/FAQ.tsx"],
  [0, "content/site.json"],
  [0, "public/images/"],
  [0, "astro.config.mjs"],
  [0, "package.json"],
];

/**
 * Elle yazılmış küçük renklendirici: dizgiler, anahtar sözcükler, JSX
 * etiketleri. Sayfada yalnızca iki sabit parça var; kütüphane gereksiz.
 */
function boya(kod: string) {
  const kalip =
    /("[^"]*")|\b(import|from|export|const|default|function|return|type)\b|(<\/?[A-Za-z][\w.]*|\/?>)|(^---$)/gm;
  const parcalar: React.ReactNode[] = [];
  let son = 0;
  let k = 0;
  for (const e of kod.matchAll(kalip)) {
    if (e.index > son) parcalar.push(kod.slice(son, e.index));
    const renk = e[1] ? "text-[#a5d6a7]" : e[2] ? "text-[#f472b6]" : e[3] ? "text-[#7dd3fc]" : "text-[var(--tn-dim)]";
    parcalar.push(
      <span key={k++} className={renk}>
        {e[0]}
      </span>,
    );
    son = e.index + e[0].length;
  }
  parcalar.push(kod.slice(son));
  return parcalar;
}

function Agac({ dallar }: { dallar: Dal[] }) {
  return (
    <ul className="tn-mono flex flex-col gap-1 text-[12.5px] leading-[1.6]">
      {dallar.map(([girinti, ad, etkin]) => (
        <li
          key={ad}
          className={`truncate rounded px-2 ${etkin ? "bg-white/[0.06] text-[var(--tn-fg)]" : "text-[var(--tn-dim)]"}`}
          style={{ paddingLeft: 8 + girinti * 14 }}
        >
          {ad}
        </li>
      ))}
    </ul>
  );
}

function KodPaneli({ dosya, kod, agac, sinif }: { dosya: string; kod: string; agac: Dal[]; sinif: string }) {
  return (
    <div className={`${sinif} grid md:grid-cols-[170px_1fr]`}>
      <div className="hidden border-r border-[var(--tn-line)] p-4 md:block">
        <Agac dallar={agac} />
      </div>
      <div className="min-w-0">
        <p className="tn-mono border-b border-[var(--tn-line)] px-5 py-2.5 text-[12px] text-[var(--tn-muted)]">{dosya}</p>
        <pre className="tn-mono overflow-x-auto p-5 text-[12.5px] leading-[1.75] text-[#e5e5e5]">
          <code>{boya(kod)}</code>
        </pre>
      </div>
    </div>
  );
}

function Cikti({ m }: { m: Metin }) {
  return (
    <section className="tn-kap pt-24 md:pt-36">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:items-center lg:gap-14">
        <div className="flex flex-col gap-8">
          <BolumBasi kicker={m.code.kicker} title={m.code.title} lead={m.code.lead} />
          <ul className="flex flex-col gap-3">
            {m.code.points.map((p) => (
              <li key={p} className="flex gap-3 text-[15px] leading-[1.55] text-[var(--tn-muted)]">
                <svg viewBox="0 0 16 16" className="mt-[3px] h-4 w-4 shrink-0 text-[#fb923c]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 8.5l3 3 7-7" />
                </svg>
                {p}
              </li>
            ))}
          </ul>
        </div>

        {/* Sekmeler CSS ile: seçili radyo düğmesi hangi paneli göstereceğini
            :has() üzerinden söylüyor. JavaScript yok. */}
        <div className="tn-kod tn-pencere relative">
          <div className="tn-pencere-ust gap-1" role="radiogroup" aria-label="Framework">
            <input type="radio" name="tn-cikti" id="tn-next" className="sr-only" defaultChecked />
            <label htmlFor="tn-next" className="tn-sekme">
              {m.code.tabNext}
            </label>
            <input type="radio" name="tn-cikti" id="tn-astro" className="sr-only" />
            <label htmlFor="tn-astro" className="tn-sekme">
              {m.code.tabAstro}
            </label>
          </div>
          <KodPaneli sinif="tn-panel-next" dosya="app/page.tsx" kod={NEXT_KOD} agac={NEXT_AGAC} />
          <KodPaneli sinif="tn-panel-astro" dosya="src/pages/index.astro" kod={ASTRO_KOD} agac={ASTRO_AGAC} />
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

/** lib/presets.ts'teki dört hazır temanın renkleri (zemin, metin, vurgu). */
const TEMALAR = [
  ["#ffffff", "#14181d", "#14181d"],
  ["#fdfaf6", "#241c15", "#c2410c"],
  ["#0e1116", "#f2f5f8", "#5b9cff"],
  ["#ffffff", "#0f1f33", "#12467f"],
] as const;

const OZEL_BLOK = `export const fields = {
  title: { type: "text", label: "Title" },
};

export default function NoticeBox({ title }: { title: string }) {
  return (
    <section className="p-[var(--pad-section)]">
      <h2 className={heading}>{title}</h2>
    </section>
  );
}`;

function Kart({
  baslik,
  metin,
  sinif = "",
  yatay = false,
  children,
}: {
  baslik: string;
  metin: string;
  sinif?: string;
  /** Geniş ekranda görsel sağda, metin solda (tam satır kaplayan kart). */
  yatay?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li className={`group flex flex-col overflow-hidden ${yatay ? "lg:flex-row-reverse" : ""} rounded-2xl border border-[var(--tn-line)] bg-[var(--tn-card)] transition-colors hover:border-[var(--tn-line-2)] ${sinif}`}>
      <div
        className={`relative flex min-h-[220px] flex-1 items-center justify-center overflow-hidden border-b border-[var(--tn-line)] bg-[radial-gradient(120%_100%_at_50%_0%,#1a1a1a,#0d0d0d)] p-6 ${
          yatay ? "lg:min-h-[160px] lg:border-b-0 lg:border-l" : ""
        }`}
      >
        {children}
      </div>
      <div className={`flex flex-col gap-1.5 p-6 ${yatay ? "lg:max-w-[440px] lg:justify-center lg:p-8" : ""}`}>
        <h3 className="text-[17px] font-semibold tracking-[-0.01em]">{baslik}</h3>
        <p className="text-[14.5px] leading-[1.6] text-[var(--tn-muted)]">{metin}</p>
      </div>
    </li>
  );
}

function Hap({ children, vurgu = false }: { children: React.ReactNode; vurgu?: boolean }) {
  return (
    <span
      className={`tn-mono inline-flex items-center gap-2 whitespace-nowrap rounded-lg border px-3 py-1.5 text-[12.5px] ${
        vurgu ? "border-[#fb923c]/50 bg-[#fb923c]/10 text-[var(--tn-fg)]" : "border-[var(--tn-line-2)] bg-[var(--tn-bg)] text-[var(--tn-muted)]"
      }`}
    >
      {children}
    </span>
  );
}

function Ozellikler({ m }: { m: Metin }) {
  const f = m.features;
  const o = f.items;
  return (
    <section id="features" className="tn-kap scroll-mt-24 pt-24 md:pt-36">
      <BolumBasi kicker={f.kicker} title={f.title} lead={f.lead} />

      <ul className="mt-12 grid gap-4 md:mt-16 md:grid-cols-2 lg:grid-cols-3">
        {/* Çok sayfa: site ağacı */}
        <Kart baslik={o.pages.title} metin={o.pages.text} sinif="md:col-span-2">
          <div className="flex w-full max-w-[520px] flex-col gap-4">
            <div className="flex items-center justify-between rounded-lg border border-dashed border-[var(--tn-line-2)] px-3 py-2 text-[12px] text-[var(--tn-dim)]">
              <span className="tn-mono">Header · Announcement · Footer</span>
              <span className="hidden sm:inline">{f.shared}</span>
            </div>
            <div className="flex flex-col gap-2">
              <Hap vurgu>/</Hap>
              <div className="ml-4 flex flex-col gap-2 border-l border-[var(--tn-line-2)] pl-4">
                <span className="flex flex-wrap gap-2">
                  <Hap>/studyo</Hap>
                  <Hap>/surec</Hap>
                  <Hap>/iletisim</Hap>
                </span>
                <Hap>/yazilar</Hap>
                <div className="ml-4 flex flex-wrap gap-2 border-l border-[var(--tn-line-2)] pl-4">
                  <Hap>/kucuk-daire</Hap>
                  <Hap>/dogal-isik</Hap>
                </div>
              </div>
            </div>
          </div>
        </Kart>

        {/* İki dil */}
        <Kart baslik={o.languages.title} metin={o.languages.text}>
          <div className="flex w-full max-w-[260px] flex-col items-stretch gap-3">
            <div className="flex items-center justify-between rounded-xl border border-[var(--tn-line-2)] bg-[var(--tn-bg)] px-4 py-3">
              <span className="tn-mono text-[13px]">/hakkimizda</span>
              <span className="tn-mono rounded bg-white/10 px-1.5 text-[11px]">tr</span>
            </div>
            <span className="tn-mono text-center text-[11px] text-[var(--tn-dim)]">hreflang ⇅</span>
            <div className="flex items-center justify-between rounded-xl border border-[#fb923c]/50 bg-[#fb923c]/10 px-4 py-3">
              <span className="tn-mono text-[13px]">/en/about</span>
              <span className="tn-mono rounded bg-white/10 px-1.5 text-[11px]">en</span>
            </div>
          </div>
        </Kart>

        {/* Tema: dört hazır tema, her biri kendi renkleriyle */}
        <Kart baslik={o.theme.title} metin={o.theme.text}>
          <div className="grid w-full max-w-[300px] grid-cols-2 gap-3">
            {TEMALAR.map(([bg, fg, vurgu], i) => (
              <div key={f.themes[i]} className="flex flex-col gap-2 rounded-xl p-3 ring-1 ring-white/10" style={{ background: bg, color: fg }}>
                <span className="text-[20px] font-semibold leading-none">Aa</span>
                <span className="text-[11px] opacity-70">{f.themes[i]}</span>
                <span className="h-2 w-10 rounded-full" style={{ background: vurgu }} />
              </div>
            ))}
          </div>
        </Kart>

        {/* Kendi bloğun: kod */}
        <Kart baslik={o.custom.title} metin={o.custom.text} sinif="md:col-span-2 lg:col-span-2">
          <div className="w-full max-w-[560px] overflow-hidden rounded-xl border border-[var(--tn-line-2)] bg-[#0b0b0b]">
            <p className="tn-mono flex items-center justify-between border-b border-[var(--tn-line)] px-4 py-2 text-[12px] text-[var(--tn-dim)]">
              <span className="hidden sm:inline">NoticeBox.tsx</span>
              <span className="truncate text-[#fb923c]">→ blocks/Custom/NoticeBox.tsx</span>
            </p>
            <pre className="tn-mono overflow-x-auto p-4 text-[12px] leading-[1.7] text-[#e5e5e5]">
              <code>{boya(OZEL_BLOK)}</code>
            </pre>
          </div>
        </Kart>

        {/* Görseller: kırpma çerçevesi ve odak noktası */}
        <Kart baslik={o.images.title} metin={o.images.text}>
          <div className="flex w-full max-w-[280px] flex-col gap-3">
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl">
              <img src="/demo/atolye-2.jpg" alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
              <div className="absolute inset-[12%] rounded-md border-2 border-white/90 shadow-[0_0_0_999px_rgb(0_0_0/0.45)]" />
              <span className="absolute left-[58%] top-[44%] flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#f43f5e]/80" />
              <span className="absolute left-[58%] top-[44%] ml-4 mt-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-white">{f.focus}</span>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {["400w", "800w", "1600w"].map((w) => (
                <Hap key={w}>{w}.webp</Hap>
              ))}
            </div>
          </div>
        </Kart>

        {/* Responsive: telefondaki site */}
        <Kart baslik={o.responsive.title} metin={o.responsive.text}>
          <div className="flex items-end gap-4">
            <div className="w-[118px] overflow-hidden rounded-[22px] border-[5px] border-[#262626] bg-black pt-2.5 shadow-2xl">
              <img src="/tanitim/telefon-atolye.jpg" alt="" loading="lazy" decoding="async" width={1170} height={2532} className="block h-auto w-full" />
            </div>
            <pre className="tn-mono mb-2 text-[11.5px] leading-[1.7] text-[var(--tn-muted)]">
              {"padding: {\n  "}
              <span className="text-[#f472b6]">base</span>
              {": 4,\n  "}
              <span className="text-[#f472b6]">md</span>
              {": 8,\n  "}
              <span className="text-[#f472b6]">lg</span>
              {": 12\n}"}
            </pre>
          </div>
        </Kart>

        {/* Sürüm geçmişi */}
        <Kart baslik={o.history.title} metin={o.history.text}>
          <ol className="flex w-full max-w-[260px] flex-col">
            {f.history.map((h, i) => (
              <li key={h} className="relative flex items-center justify-between gap-3 border-l border-[var(--tn-line-2)] py-2.5 pl-5">
                <span className={`absolute -left-[5px] h-[9px] w-[9px] rounded-full ${i === 0 ? "tn-ates" : "bg-[#3a3a3a]"}`} />
                <span className={`text-[13px] ${i === 0 ? "text-[var(--tn-fg)]" : "text-[var(--tn-muted)]"}`}>{h}</span>
                {i === 2 ? <span className="rounded-md border border-[var(--tn-line-2)] px-2 py-0.5 text-[11px] text-[var(--tn-fg)]">{f.restore}</span> : null}
              </li>
            ))}
          </ol>
        </Kart>

        {/* Gidiş dönüş: zip ⇄ editör */}
        <Kart baslik={o.roundtrip.title} metin={o.roundtrip.text} sinif="lg:col-span-3" yatay>
          <div className="flex items-center gap-3">
            <Hap>site.zip</Hap>
            <svg viewBox="0 0 40 16" className="h-4 w-10 text-[var(--tn-dim)]" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
              <path d="M2 5h34l-4-3M38 11H4l4 3" />
            </svg>
            <Hap vurgu>/edit</Hap>
          </div>
        </Kart>
      </ul>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

const ORNEKLER = ["atolye", "kepenk", "mimarlik", "bahce"] as const;

function Ornekler({ m }: { m: Metin }) {
  const e = m.examples;
  return (
    <section id="examples" className="tn-kap scroll-mt-24 pt-24 md:pt-36">
      <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
        <BolumBasi kicker={e.kicker} title={e.title} lead={e.lead} />
        <a href="/preview" className="tn-dugme tn-dugme-ikinci tn-dugme-kucuk shrink-0">
          {m.footer.links.examples}
          <Ok className="h-3.5 w-3.5" />
        </a>
      </div>
      <ul className="mt-12 grid gap-5 md:mt-16 md:grid-cols-2">
        {ORNEKLER.map((id) => {
          const o = e.items[id];
          return (
            <li key={id}>
              <a href={`/preview/${id}`} className="group block">
                <div className="tn-pencere transition-transform duration-300 group-hover:-translate-y-1">
                  <div className="tn-pencere-ust h-8">
                    <span className="flex gap-1.5">
                      <span className="tn-nokta h-2 w-2" />
                      <span className="tn-nokta h-2 w-2" />
                      <span className="tn-nokta h-2 w-2" />
                    </span>
                  </div>
                  <img
                    src={`/tanitim/ornek-${id}.jpg`}
                    alt={`${o.name}: ${o.kind}`}
                    width={2160}
                    height={1350}
                    loading="lazy"
                    decoding="async"
                    className="block aspect-[16/10] h-auto w-full object-cover object-top"
                  />
                </div>
                <div className="mt-4 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[16px] font-semibold">{o.name}</p>
                    <p className="text-[14px] text-[var(--tn-muted)]">
                      {o.kind} · <span className="tn-mono text-[13px]">{o.meta}</span>
                    </p>
                  </div>
                  <span className="mt-0.5 flex items-center gap-1.5 text-[14px] text-[var(--tn-muted)] transition-colors group-hover:text-[var(--tn-fg)]">
                    {e.open}
                    <Ok className="h-3.5 w-3.5" />
                  </span>
                </div>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

/**
 * scripts/verify-export.mjs'nin çıktısından kısaltılmış satırlar (sayılar ve
 * dosya listeleri atıldı). Betik Türkçe yazıyor; İngilizce sayfada da
 * çevrilmeden duruyor.
 */
const DOGRULAMA: { t: string; c?: string }[] = [
  { t: "$ npm run verify:export", c: "text-[var(--tn-fg)]" },
  { t: "" },
  { t: "▸ Zip üretiliyor — data/demos/atolye.json", c: "text-[var(--tn-fg)] font-medium" },
  { t: "▸ Çıktı içeriği denetleniyor", c: "text-[var(--tn-fg)] font-medium" },
  { t: "  ✓ sadece kullanılan bloklar var" },
  { t: "  ✓ studio dosyası sızmamış" },
  { t: "  ✓ content/site.json'da base64 yok" },
  { t: "  ✓ Türkçe çıktı: blok/lib dosyaları kaynağın bayt bayt aynısı" },
  { t: "▸ npm run build", c: "text-[var(--tn-fg)] font-medium" },
  { t: "  ✓ build tamamlandı" },
  { t: "  ✓ uyarı yok" },
  { t: "" },
  { t: "HEPSİ GEÇTİ", c: "text-emerald-400 font-semibold" },
];

function Dogrulama({ m }: { m: Metin }) {
  return (
    <section className="tn-kap pt-24 md:pt-36">
      <div className="grid gap-10 lg:grid-cols-2 lg:items-center lg:gap-16">
        <BolumBasi kicker={m.verify.kicker} title={m.verify.title} lead={m.verify.lead} />
        <div className="tn-pencere">
          <div className="tn-pencere-ust">
            <span className="flex gap-1.5">
              <span className="tn-nokta" />
              <span className="tn-nokta" />
              <span className="tn-nokta" />
            </span>
            <span className="tn-mono mx-auto text-[12px] text-[var(--tn-dim)]">zsh</span>
            <span className="w-[42px]" />
          </div>
          <div className="tn-mono overflow-x-auto p-5 text-[12px] leading-[1.75] text-[var(--tn-muted)] md:text-[13px]">
            {DOGRULAMA.map((s, i) => (
              <p key={i} className={`whitespace-pre ${s.c ?? ""}`}>
                {s.t.startsWith("  ✓") ? (
                  <>
                    {"  "}
                    <span className="text-emerald-400">✓</span>
                    {s.t.slice(3)}
                  </>
                ) : (
                  s.t || "\u00a0"
                )}
              </p>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

function Sorular({ m }: { m: Metin }) {
  return (
    <section className="tn-kap pt-24 md:pt-36">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
        <h2 className="tn-gri-metin text-[32px] font-semibold tracking-[-0.035em] md:text-[48px]">{m.faq.title}</h2>
        <div className="border-t border-[var(--tn-line)]">
          {m.faq.items.map((s) => (
            <details key={s.q} className="tn-soru group border-b border-[var(--tn-line)]">
              <summary className="flex cursor-pointer items-center justify-between gap-6 py-5 text-[16px] font-medium md:text-[17px]">
                {s.q}
                <span aria-hidden="true" className="relative h-3.5 w-3.5 shrink-0 text-[var(--tn-muted)]">
                  <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-current" />
                  <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-current transition-transform duration-200 group-open:rotate-90 group-open:opacity-0" />
                </span>
              </summary>
              <p className="max-w-[62ch] pb-6 pr-8 text-[15px] leading-[1.65] text-[var(--tn-muted)]">{s.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

function SonCagri({ m }: { m: Metin }) {
  return (
    <section className="tn-kap pt-24 md:pt-36">
      <div className="relative isolate overflow-hidden rounded-3xl border border-[var(--tn-line)] bg-[#0d0d0d] px-6 py-16 text-center md:px-12 md:py-24">
        <div aria-hidden="true" className="tn-izgara absolute inset-0 -z-10" />
        <div aria-hidden="true" className="tn-parilti absolute -bottom-24 left-1/2 -z-10 h-48 w-[80%] -translate-x-1/2" />
        <KilnLogo className="mx-auto h-12 w-12" />
        <h2 className="tn-gri-metin mx-auto mt-6 max-w-[18ch] text-[32px] font-semibold leading-[1.08] tracking-[-0.035em] md:text-[52px]">
          {m.cta.title}
        </h2>
        <p className="mx-auto mt-4 max-w-[48ch] text-[16px] leading-[1.6] text-[var(--tn-muted)] md:text-[18px]">{m.cta.text}</p>
        <div className="mt-9 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <a href="/edit" className="tn-dugme tn-dugme-ana">
            {m.hero.primary}
            <Ok className="h-4 w-4" />
          </a>
          <a href="/preview" className="tn-dugme tn-dugme-ikinci">
            {m.footer.links.examples}
          </a>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

function Alt({ m, dil }: { m: Metin; dil: Dil }) {
  const b = m.footer.links;
  const baglantilar = [
    { href: DEPO, label: b.github },
    { href: `${DEPO}/tree/main/docs`, label: b.docs },
    { href: `${DEPO}/blob/main/ROADMAP.md`, label: b.roadmap },
    { href: `${DEPO}/blob/main/CHANGELOG.md`, label: b.changelog },
    { href: "/preview", label: b.examples },
  ];
  const oteki: Dil = dil === "en" ? "tr" : "en";
  return (
    <footer className="mt-24 border-t border-[var(--tn-line)] md:mt-32">
      <div className="tn-kap flex flex-col gap-8 py-10 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-col gap-3">
          <a href={ADRES[dil]} className="flex items-center gap-2.5 text-[16px] font-semibold">
            <KilnLogo className="h-6 w-6" />
            Kiln
          </a>
          <p className="max-w-[36ch] text-[14px] text-[var(--tn-muted)]">{m.footer.tagline}</p>
          <p className="text-[13px] text-[var(--tn-dim)]">{m.footer.license}</p>
        </div>
        <nav className="grid grid-cols-2 gap-x-10 gap-y-3 text-[14px] text-[var(--tn-muted)] sm:flex sm:flex-wrap sm:gap-x-7">
          {baglantilar.map((l) => (
            <a key={l.href} href={l.href} className="transition-colors hover:text-[var(--tn-fg)]">
              {l.label}
            </a>
          ))}
          <a href={ADRES[oteki]} hrefLang={oteki} lang={oteki} className="transition-colors hover:text-[var(--tn-fg)]">
            {m.nav.dilEtiketi}
          </a>
        </nav>
      </div>
    </footer>
  );
}

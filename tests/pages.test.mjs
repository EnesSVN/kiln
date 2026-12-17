import assert from "node:assert/strict";
import test from "node:test";

/**
 * Çok sayfa: şemanın eski kayıtları taşıması, adres kuralları ve editörün
 * sayfa işlemleri (lib/pages.ts). Asıl iddialar:
 *
 * - tek sayfalık eski site (sürüm 1) hiçbir şey kaybetmeden ana sayfa olur;
 * - menü, duyuru ve alt bilgi her sayfada aynı kalır;
 * - sayfanın adresi değişince ya da sayfa silinince ona giden bağlantılar
 *   ölü kalmaz.
 */
const { parseSite, SiteSchema } = await import("../.test-build/lib/schema.js");
const sayfa = await import("../.test-build/lib/pages.js");

const TOKENS = {
  colors: { bg: "#fff", fg: "#000", muted: "#666", primary: "#000", primaryFg: "#fff", border: "#eee" },
  font: { heading: "inter", body: "inter" },
  scale: { h1: 65, h2: 33, h3: 21, body: 17 },
  radius: 8,
  spacing: "normal",
};

const ust = () => ({
  id: "ust",
  type: "HeaderMinimal",
  props: { brand: "Kesit", links: [{ label: "Hizmetler", href: "#hizmetler" }, { label: "Blog", href: "https://x.dev" }] },
});
const alt = () => ({
  id: "alt",
  type: "Footer",
  props: { links: { items: [{ label: "Hizmetler", href: "#hizmetler" }] } },
});

const site = () => ({
  id: "s1",
  version: 2,
  meta: { title: "Kesit", description: "Mimarlık", lang: "tr" },
  tokens: TOKENS,
  pages: [
    {
      slug: "",
      title: "Ana sayfa",
      nodes: [
        ust(),
        { id: "h", type: "HeroText", props: { title: "Merhaba" } },
        { id: "svc", type: "Services", props: { anchorId: "hizmetler", title: "Hizmetler" } },
        alt(),
      ],
    },
  ],
});

test("M8/M68: index, 404 ve 500 ayrılmış; bu adreslerle kaydedilmiş sayfa bağlantılarıyla taşınıyor", () => {
  for (const slug of ["index", "404", "500"]) assert.equal(sayfa.slugSorunu(slug, []), "pageSlugReserved", slug);
  const s = site();
  s.pages[0].nodes[0].props.links.push({ label: "Dizin", href: "/index#ekip" }, { label: "Yok", href: "/404" });
  s.pages.push(
    { slug: "index", title: "Dizin", nodes: [{ id: "a", type: "Article", props: { body: "[bak](/index) ve [ana](/)" } }] },
    { slug: "404", title: "Yok", nodes: [] },
  );
  const okunan = parseSite(s);
  assert.deepEqual(
    okunan.pages.map((p) => p.slug),
    ["", "index-sayfa", "404-sayfa"],
  );
  const linkler = okunan.pages[0].nodes[0].props.links.map((l) => l.href);
  assert.deepEqual(linkler, ["#hizmetler", "https://x.dev", "/index-sayfa#ekip", "/404-sayfa"]);
  assert.equal(okunan.pages[1].nodes[0].props.body, "[bak](/index-sayfa) ve [ana](/)");
  // Sorunsuz site olduğu gibi geçiyor.
  assert.deepEqual(parseSite(site()), parseSite(site()));
});

test("eski tek sayfalık site (sürüm 1) ana sayfası olarak okunuyor", () => {
  const { pages, ...ustBilgi } = site();
  const eski = { ...ustBilgi, version: 1, nodes: pages[0].nodes };
  const okunan = parseSite(eski);
  assert.equal(okunan.version, 2);
  assert.equal(okunan.pages.length, 1);
  assert.equal(okunan.pages[0].slug, "");
  assert.equal(okunan.pages[0].title, "Ana sayfa");
  assert.deepEqual(okunan.pages[0].nodes, eski.nodes);
  assert.equal("nodes" in okunan, false);
});

test("İngilizce eski sitenin ana sayfası Home adını alıyor", () => {
  const { pages, ...ustBilgi } = site();
  const eski = { ...ustBilgi, meta: { ...ustBilgi.meta, lang: "en" }, version: 1, nodes: [] };
  assert.equal(parseSite(eski).pages[0].title, "Home");
});

test("şema: tam olarak bir ana sayfa ve geçerli, benzersiz adresler", () => {
  const hata = (degistir) => {
    const s = site();
    degistir(s);
    const r = SiteSchema.safeParse(s);
    assert.equal(r.success, false, JSON.stringify(s.pages.map((p) => p.slug)));
  };
  hata((s) => (s.pages[0].slug = "giris"));
  hata((s) => s.pages.push({ slug: "", title: "İkinci", nodes: [] }));
  hata((s) => s.pages.push({ slug: "Hakkimizda", title: "x", nodes: [] }));
  hata((s) => s.pages.push({ slug: "a--b", title: "x", nodes: [] }));
  hata((s) => s.pages.push({ slug: "x", title: "x", nodes: [] }, { slug: "x", title: "y", nodes: [] }));
  hata((s) => (s.pages = []));

  const s = site();
  s.pages.push({ slug: "hakkimizda", title: "Hakkımızda", nodes: [] });
  assert.equal(SiteSchema.safeParse(s).success, true);
  // Ayrılmış adres reddedilmiyor, yeni bir adrese taşınıyor (aşağıda).
  s.pages.push({ slug: "sitemap", title: "x", nodes: [] });
  assert.equal(SiteSchema.parse(s).pages.at(-1).slug, "sitemap-sayfa");
});

test("adres üretimi Türkçe harfleri sadeleştiriyor ve ayrılmış adresleri atlıyor", () => {
  assert.equal(sayfa.slugUret("Hakkımızda & Ekibimiz"), "hakkimizda-ekibimiz");
  assert.equal(sayfa.slugUret("  Sıkça Sorulan Sorular  "), "sikca-sorulan-sorular");
  const s = site();
  s.pages.push({ slug: "hakkimizda", title: "Hakkımızda", nodes: [] });
  assert.equal(sayfa.bosSlug(s, "Hakkımızda"), "hakkimizda-2");
  assert.equal(sayfa.bosSlug(s, "Sitemap"), "sitemap-2");
  assert.equal(sayfa.bosSlug(s, "★"), "sayfa");
  assert.equal(sayfa.slugSorunu("", []), "pageSlugEmpty");
  assert.equal(sayfa.slugSorunu("api", []), "pageSlugReserved");
  assert.equal(sayfa.slugSorunu("a_b", []), "pageSlugInvalid");
  assert.equal(sayfa.slugSorunu("hakkimizda", ["hakkimizda"]), "pageSlugTaken");
  assert.equal(sayfa.slugSorunu("hakkimizda", []), null);
});

test("sayfa ekle: ortak bloklar aynı kimlikle geliyor, çapalar ana sayfaya, menüye bağlantı", () => {
  const once = site();
  const kopya = JSON.parse(JSON.stringify(once));
  const s = sayfa.sayfaEkle(once, { title: "Hakkımızda", slug: "hakkimizda", menuyeEkle: true });
  assert.deepEqual(once, kopya, "verilen site değişmedi");

  const yeni = s.pages[1];
  assert.equal(yeni.slug, "hakkimizda");
  assert.deepEqual(
    yeni.nodes.map((n) => n.id),
    ["ust", "alt"],
    "menü üstte, alt bilgi altta, aradaki bloklar kopyalanmıyor",
  );
  const menu = yeni.nodes[0].props.links;
  assert.deepEqual(menu, [
    { label: "Hizmetler", href: "/#hizmetler" },
    { label: "Blog", href: "https://x.dev" },
    { label: "Hakkımızda", href: "/hakkimizda" },
  ]);
  // Ana sayfadaki menü de aynı değişikliği aldı; kopyalar ayrı nesneler.
  assert.deepEqual(s.pages[0].nodes[0].props, yeni.nodes[0].props);
  assert.notEqual(s.pages[0].nodes[0].props, yeni.nodes[0].props);
  assert.equal(s.pages[1].nodes[1].props.links.items[0].href, "/#hizmetler");
  // Ortak olmayan bloğa dokunulmadı.
  assert.equal(s.pages[0].nodes[2], once.pages[0].nodes[2]);
  assert.equal(SiteSchema.safeParse(s).success, true);
});

test("sayfa ekle: menüye eklemeden ve geçersiz adresle", () => {
  const s = sayfa.sayfaEkle(site(), { title: "Gizli", slug: "gizli", menuyeEkle: false });
  assert.equal(s.pages[1].nodes[0].props.links.length, 2);
  assert.throws(() => sayfa.sayfaEkle(s, { title: "x", slug: "gizli", menuyeEkle: false }), /pageSlugTaken/);
  assert.throws(() => sayfa.sayfaEkle(s, { title: "x", slug: "robots", menuyeEkle: false }), /pageSlugReserved/);
});

test("ortak blok: bir sayfada değişince öteki sayfalarda da değişiyor", () => {
  let s = sayfa.sayfaEkle(site(), { title: "Hakkımızda", slug: "hakkimizda", menuyeEkle: true });
  const nodes = JSON.parse(JSON.stringify(s.pages[1].nodes));
  nodes[0].props.brand = "Kesit Mimarlık";
  s = sayfa.sayfaDugumleriniYaz(s, "hakkimizda", nodes);
  assert.equal(s.pages[0].nodes[0].props.brand, "Kesit Mimarlık");
  assert.ok(sayfa.ortakMi(s, "ust", ""));
  assert.ok(!sayfa.ortakMi(s, "h", ""));
});

test("adres değişince bağlantılar ve aynı adlı menü yazısı yeni sayfaya taşınıyor", () => {
  let s = sayfa.sayfaEkle(site(), { title: "Hakkımızda", slug: "hakkimizda", menuyeEkle: true });
  s.pages[0].nodes[1].props.cta = { label: "Ekibi tanı", href: "/hakkimizda#ekip" };
  s = sayfa.sayfaGuncelle(s, "hakkimizda", { title: "Biz", slug: "biz" });
  assert.deepEqual(
    s.pages.map((p) => [p.slug, p.title]),
    [
      ["", "Ana sayfa"],
      ["biz", "Biz"],
    ],
  );
  for (const p of s.pages) assert.deepEqual(p.nodes[0].props.links[2], { label: "Biz", href: "/biz" });
  assert.deepEqual(s.pages[0].nodes[1].props.cta, { label: "Ekibi tanı", href: "/biz#ekip" });
  // Ana sayfanın çapalarına ("/#hizmetler") dokunulmadı.
  assert.equal(s.pages[1].nodes[0].props.links[0].href, "/#hizmetler");
});

test("açıklama silinebiliyor; ana sayfanın adresi değişmiyor", () => {
  let s = sayfa.sayfaEkle(site(), {
    title: "Hakkımızda",
    slug: "hakkimizda",
    description: "Biz kimiz",
    menuyeEkle: false,
  });
  assert.equal(s.pages[1].description, "Biz kimiz");
  s = sayfa.sayfaGuncelle(s, "hakkimizda", { description: undefined });
  assert.equal("description" in s.pages[1], false);
  s = sayfa.sayfaGuncelle(s, "", { title: "Giriş", slug: "giris" });
  assert.equal(s.pages[0].slug, "");
  assert.equal(s.pages[0].title, "Giriş");
});

test("arama ve paylaşım ayarları: kaydediliyor, boşaltılınca anahtarıyla siliniyor", () => {
  let s = sayfa.sayfaEkle(site(), { title: "Hakkımızda", slug: "hakkimizda", menuyeEkle: false });
  s = sayfa.sayfaGuncelle(s, "hakkimizda", {
    seoTitle: "  Biz kimiz | Kesit  ",
    ogImage: "/paylas.png",
    noindex: true,
  });
  const p = s.pages[1];
  assert.equal(p.seoTitle, "Biz kimiz | Kesit");
  assert.equal(p.ogImage, "/paylas.png");
  assert.equal(p.noindex, true);
  assert.doesNotThrow(() => parseSite(s));
  // Başka bir alanı değiştirmek ayarlara dokunmuyor.
  s = sayfa.sayfaGuncelle(s, "hakkimizda", { title: "Biz" });
  assert.equal(s.pages[1].seoTitle, "Biz kimiz | Kesit");
  s = sayfa.sayfaGuncelle(s, "hakkimizda", { seoTitle: "", ogImage: undefined, noindex: false });
  for (const alan of ["seoTitle", "ogImage", "noindex"]) assert.equal(alan in s.pages[1], false, alan);
});

test("sayfa başlığı, açıklaması ve paylaşım görseli: boşsa sitenin kendisininki", () => {
  const s = site();
  s.meta.ogImage = "/site.png";
  const ana = s.pages[0];
  const diger = { slug: "surec", title: "Süreç", nodes: [] };
  assert.equal(sayfa.sayfaBasligi(s, ana), "Kesit");
  assert.equal(sayfa.sayfaBasligi(s, diger), "Süreç | Kesit");
  assert.equal(sayfa.sayfaBasligi(s, { ...diger, seoTitle: "Nasıl çalışıyoruz" }), "Nasıl çalışıyoruz");
  assert.equal(sayfa.sayfaAciklamasi(s, diger), "Mimarlık");
  // Ana sayfanın kendi açıklaması da kullanılıyor (panel o alanı gösteriyor).
  assert.equal(sayfa.sayfaAciklamasi(s, { ...ana, description: "Giriş" }), "Giriş");
  assert.equal(sayfa.sayfaGorseli(s, diger), "/site.png");
  assert.equal(sayfa.sayfaGorseli(s, { ...diger, ogImage: "/surec.png" }), "/surec.png");
  assert.equal(sayfa.sayfaGorseli({ ...s, meta: { ...s.meta, ogImage: undefined } }, diger), undefined);
});

test("sayfa silinince listelerdeki bağlantıları gidiyor, bağlantı başına bir kez sayılıyor", () => {
  let s = sayfa.sayfaEkle(site(), { title: "Hakkımızda", slug: "hakkimizda", menuyeEkle: true });
  s = sayfa.sayfaEkle(s, { title: "Blog", slug: "blog", menuyeEkle: true });
  const { site: sonra, kaldirilan } = sayfa.sayfaSil(s, "hakkimizda");
  assert.equal(kaldirilan, 1, "menü üç sayfada var ama tek bağlantı");
  assert.deepEqual(
    sonra.pages.map((p) => p.slug),
    ["", "blog"],
  );
  for (const p of sonra.pages) {
    assert.ok(!JSON.stringify(p.nodes).includes("/hakkimizda"));
    assert.equal(p.nodes[0].props.links.at(-1).href, "/blog");
  }
  assert.equal(sayfa.sayfaSil(sonra, "").site, sonra, "ana sayfa silinmez");
});

test("M10: hizmet kartı ve logo bağlantıları sayfa adresiyle birlikte taşınıyor", () => {
  let s = sayfa.sayfaEkle(site(), { title: "Hakkımızda", slug: "hakkimizda", menuyeEkle: false });
  s.pages[0].nodes[2].props.items = [
    { icon: "onay", title: "Ekip", text: "…", href: "/hakkimizda#ekip" },
    { icon: "onay", title: "Dış", text: "…", href: "https://x.dev" },
  ];
  s.pages[0].nodes.splice(3, 0, {
    id: "logo",
    type: "LogoStrip",
    props: { items: [{ image: { src: "/a.png", alt: "A" }, href: "/hakkimizda" }] },
  });
  s = sayfa.sayfaGuncelle(s, "hakkimizda", { title: "Hakkımızda", slug: "biz" });
  const [ekip, dis] = s.pages[0].nodes[2].props.items;
  assert.equal(ekip.href, "/biz#ekip");
  assert.equal(ekip.title, "Ekip", "etiketi olmayan kartın başlığına dokunulmuyor");
  assert.equal(dis.href, "https://x.dev");
  assert.equal(s.pages[0].nodes[3].props.items[0].href, "/biz");
});

test("M59: sayfa silinince kart yerinde kalıyor, yazıdaki bağlantı düz metne dönüyor", () => {
  let s = sayfa.sayfaEkle(site(), { title: "Ekip", slug: "ekip", menuyeEkle: true });
  s.pages[0].nodes.splice(3, 0, {
    id: "kart",
    type: "Kartlar",
    props: {
      items: [
        { title: "Biz kimiz", text: "Uzun anlatım", label: "Tanış", href: "/ekip" },
        { label: "Ekip", href: "/ekip" },
      ],
    },
  });
  s.pages[0].nodes.splice(4, 0, {
    id: "yazi",
    type: "Article",
    props: { body: "Bize [ekibimiz](/ekip#usta) ve [blog](https://x.dev) yazıyor." },
  });
  const { site: sonra, kaldirilan } = sayfa.sayfaSil(s, "ekip");
  const items = sonra.pages[0].nodes[3].props.items;
  assert.equal(items.length, 1, "yalnızca etiket+adres öğesi listeden çıktı");
  assert.equal(items[0].title, "Biz kimiz", "kartın içeriği yerinde");
  assert.equal(sonra.pages[0].nodes[4].props.body, "Bize ekibimiz ve [blog](https://x.dev) yazıyor.");
  // Menüdeki bağlantı, kart listesindeki yalın bağlantı ve yazıdaki bağlantı.
  assert.equal(kaldirilan, 3);
});

test("sıralama: ana sayfa hep başta", () => {
  let s = sayfa.sayfaEkle(site(), { title: "A", slug: "a", menuyeEkle: false });
  s = sayfa.sayfaEkle(s, { title: "B", slug: "b", menuyeEkle: false });
  assert.deepEqual(sayfa.sayfaTasi(s, "b", -1).pages.map((p) => p.slug), ["", "b", "a"]);
  assert.equal(sayfa.sayfaTasi(s, "a", -1), s);
  assert.equal(sayfa.sayfaTasi(s, "", 1), s);
});

test("önizleme bağlantıları önizleme adresine çevriliyor, dış adreslere dokunulmuyor", () => {
  const s = sayfa.sayfaEkle(site(), { title: "Hakkımızda", slug: "hakkimizda", menuyeEkle: true });
  const adres = (hedef, capa) => `/preview/x${hedef ? `/${hedef}` : ""}${capa ? `#${capa}` : ""}`;
  const ana = sayfa.onizlemeDugumleri(s, "", adres);
  assert.deepEqual(
    ana[0].props.links.map((l) => l.href),
    ["#hizmetler", "https://x.dev", "/preview/x/hakkimizda"],
  );
  const hk = sayfa.onizlemeDugumleri(s, "hakkimizda", adres);
  assert.equal(hk[0].props.links[0].href, "/preview/x#hizmetler");
  // Asıl site değişmedi.
  assert.equal(s.pages[0].nodes[0].props.links[0].href, "/#hizmetler");
});

test("başlık logosu önizlemede de ana sayfaya gidiyor (M13)", () => {
  let s = sayfa.sayfaEkle(site(), { title: "Hakkımızda", slug: "hakkimizda", menuyeEkle: true });
  s = sayfa.sayfaEkle(s, {
    title: "İletişim",
    slug: "iletisim",
    menuyeEkle: false,
    nodes: [{ id: "u2", type: "HeaderSplit", props: { logo: "Kesit", logoHref: "/hakkimizda#ekip", links: [] } }],
  });
  const adres = (hedef, capa) => `/preview/x${hedef ? `/${hedef}` : ""}${capa ? `#${capa}` : ""}`;
  // Verisinde logoHref olmayan başlık: logo studio'nun ana sayfasına değil
  // önizlenen sitenin ana sayfasına gidiyor; alt sayfada da öyle.
  assert.equal(sayfa.onizlemeDugumleri(s, "", adres)[0].props.logoHref, "/preview/x");
  assert.equal(sayfa.onizlemeDugumleri(s, "hakkimizda", adres)[0].props.logoHref, "/preview/x");
  // Verilen adres de öteki bağlantılar gibi çevriliyor.
  assert.equal(
    sayfa.onizlemeDugumleri(s, "iletisim", adres).find((n) => n.id === "u2").props.logoHref,
    "/preview/x/hakkimizda#ekip",
  );
  // Başlık olmayan bloklara logo adresi eklenmiyor; asıl site değişmiyor.
  assert.ok(!("logoHref" in sayfa.onizlemeDugumleri(s, "", adres)[1].props));
  assert.ok(!("logoHref" in s.pages[0].nodes[0].props));
});

test("yazı metnindeki bağlantılar önizlemede ve adres değişince çevriliyor", () => {
  let s = sayfa.sayfaEkle(site(), { title: "Hakkımızda", slug: "hakkimizda", menuyeEkle: false });
  s = sayfa.sayfaEkle(s, {
    title: "Yazı",
    slug: "yazi",
    menuyeEkle: false,
    post: { date: "2026-12-01" },
    nodes: [
      {
        id: "m",
        type: "Article",
        props: { body: "[Biz](/hakkimizda), [bölüm](/hakkimizda#ekip), [dış](https://x.dev), [yok](/yok)" },
      },
    ],
  });
  const adres = (hedef, capa) => `/preview/x${hedef ? `/${hedef}` : ""}${capa ? `#${capa}` : ""}`;
  const metin = () => s.pages.find((p) => p.slug === "yazi").nodes.find((n) => n.id === "m").props.body;
  const on = sayfa.onizlemeDugumleri(s, "yazi", adres).find((n) => n.id === "m").props.body;
  assert.equal(on, "[Biz](/preview/x/hakkimizda), [bölüm](/preview/x/hakkimizda#ekip), [dış](https://x.dev), [yok](/yok)");
  s = sayfa.sayfaGuncelle(s, "hakkimizda", { slug: "biz" });
  assert.equal(metin(), "[Biz](/biz), [bölüm](/biz#ekip), [dış](https://x.dev), [yok](/yok)");
});

test("şema geçersiz tema rengini reddetmez, varsayılana onarır (M2)", () => {
  const site = parseSite({
    version: 2,
    meta: { title: "Kesit", description: "" },
    tokens: { ...TOKENS, colors: { ...TOKENS.colors, bg: "#fffff", primary: 'red;}"', fg: 42 } },
    pages: [{ slug: "", title: "Ana sayfa", nodes: [] }],
  });
  assert.equal(site.tokens.colors.bg, "#ffffff");
  assert.equal(site.tokens.colors.primary, "#14181d");
  assert.equal(site.tokens.colors.fg, "#14181d");
  // Geçerli renkler olduğu gibi kalır.
  assert.equal(site.tokens.colors.muted, "#666");
});

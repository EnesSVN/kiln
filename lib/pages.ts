/**
 * Sayfa işlemleri — editörün saf yardımcıları.
 *
 * Studio'ya ait, çıktıya GİTMEZ. Tarayıcıya ve React'e dokunmuyor; her
 * fonksiyon yeni bir Site döndürüyor, verileni DEĞİŞTİRMİYOR. Testler
 * doğrudan bunları çağırıyor (tests/pages.test.mjs).
 *
 * Ortak bloklar: üst menü, duyuru ve alt bilgi her sayfada aynı olmalı.
 * Yeni sayfa açılırken bu bloklar AYNI KİMLİKLE kopyalanıyor; bir sayfada
 * düzenlenen blok, kimliği ve tipi aynı olan kopyalarına da yazılıyor
 * (sayfaDugumleriniYaz). Kullanıcı menüyü dört sayfada ayrı ayrı
 * güncellemek zorunda kalmıyor. Kopya bir sayfadan silinirse yalnızca o
 * sayfadan gider.
 */
import {
  ANA_SAYFA,
  ORTAK_TIPLER,
  anaSayfa,
  sayfaAciklamasi,
  sayfaBasligi,
  sayfaGorseli,
  sayfaYolu,
  slugSorunu,
  slugUret,
  tumDugumler,
} from "./pages-core.mjs";
import type { Link, Page, Site, SiteNode } from "./types";

export {
  ANA_SAYFA,
  anaSayfa,
  sayfaAciklamasi,
  sayfaBasligi,
  sayfaGorseli,
  sayfaYolu,
  slugSorunu,
  slugUret,
  tumDugumler,
};

/** Üst menü blokları — yeni sayfanın bağlantısı bunların `links`'ine eklenir. */
const MENU_TIPLERI = new Set(["HeaderMinimal", "HeaderCentered", "HeaderSplit"]);

const kopyala = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export function sayfaBul(site: Site, slug: string): Page | undefined {
  return site.pages.find((p) => p.slug === slug);
}

/** Aynı kimlik ve tipte blok başka bir sayfada da var mı? */
export function ortakMi(site: Site, id: string, aktifSlug: string): boolean {
  const ana = site.pages.find((p) => p.slug === aktifSlug)?.nodes.find((n) => n.id === id);
  if (!ana) return false;
  return site.pages.some(
    (p) => p.slug !== aktifSlug && p.nodes.some((n) => n.id === id && n.type === ana.type),
  );
}

/**
 * Bir sayfanın bloklarını yazar ve ortak blokları öteki sayfalara taşır.
 *
 * Eşleşme kimlik VE tip: yalnızca kimlik yetmez, elle yazılmış iki
 * sayfada tesadüfen aynı kimlik farklı bloklara verilmiş olabilir.
 */
export function sayfaDugumleriniYaz(site: Site, slug: string, nodes: SiteNode[]): Site {
  const anahtar = (n: SiteNode) => `${n.type}\u0000${n.id}`;
  const yeni = new Map(nodes.map((n) => [anahtar(n), n]));

  const pages = site.pages.map((p) => {
    if (p.slug === slug) return { ...p, nodes };
    let degisti = false;
    const guncel = p.nodes.map((n) => {
      const kaynak = yeni.get(anahtar(n));
      if (!kaynak || JSON.stringify(kaynak.props) === JSON.stringify(n.props)) return n;
      degisti = true;
      return { ...n, props: kopyala(kaynak.props) };
    });
    return degisti ? { ...p, nodes: guncel } : p;
  });
  return { ...site, pages };
}

/**
 * Yazı metnindeki ("body") Markdown bağlantılarının adreslerini çevirir:
 * "[metin](/adres)". Desen lib/rich-text.ts'teki bağlantı deseniyle aynı.
 */
export function metinBaglantilariniCevir(metin: string, cevir: (href: string) => string): string {
  return metin.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, yazi: string, href: string) => `[${yazi}](${cevir(href)})`);
}

/** Adres taşıyan nesne: menü bağlantısı, düğme, hizmet kartı, logo… */
type Adresli = { href: string; label?: unknown };

/**
 * Bir değerdeki adres taşıyan nesneler — yerinde gezer.
 *
 * Etiketi olmayanlar da dahil: hizmet kartının ve logo şeridinin
 * bağlantısı { title, href } ya da { image, href } biçiminde. Yalnızca
 * { label, href } aranınca sayfa yeniden adlandırıldığında bu bağlantılar
 * eski adreste kalıyordu.
 */
function baglantilariGez(deger: unknown, ziyaret: (l: Adresli) => void): void {
  if (Array.isArray(deger)) return deger.forEach((d) => baglantilariGez(d, ziyaret));
  if (!deger || typeof deger !== "object") return;
  const o = deger as Record<string, unknown>;
  if (typeof o.href === "string") ziyaret(o as Adresli);
  Object.values(o).forEach((d) => baglantilariGez(d, ziyaret));
}

/** Yalnızca etiket ve adresten oluşan liste öğesi (menü, alt bilgi). */
function yalinBaglanti(d: unknown): d is Link {
  if (!d || typeof d !== "object" || Array.isArray(d)) return false;
  const o = d as Record<string, unknown>;
  return (
    typeof o.label === "string" &&
    typeof o.href === "string" &&
    Object.keys(o).every((k) => k === "label" || k === "href")
  );
}

/** Sayfaya giden adres mi: "/hakkimizda" ya da "/hakkimizda#ekip". */
function sayfayaGider(href: string, yol: string): boolean {
  return href === yol || href.startsWith(`${yol}#`) || (yol === "/" && href.startsWith("/#"));
}

/**
 * Yeni bir sayfa için kullanılabilir adres: "yeni-sayfa", "yeni-sayfa-2"…
 * Başlık slug'a çevrilemiyorsa (yalnızca simge) "sayfa" tabanı kullanılır.
 */
export function bosSlug(site: Site, baslik: string, taban = "sayfa"): string {
  const kok = slugUret(baslik) || taban;
  const dolu = site.pages.map((p) => p.slug);
  if (!slugSorunu(kok, dolu)) return kok;
  for (let i = 2; ; i += 1) {
    const aday = `${kok}-${i}`;
    if (!slugSorunu(aday, dolu)) return aday;
  }
}

export type YeniSayfa = {
  title: string;
  slug: string;
  description?: string;
  /** Üst menülere bu sayfanın bağlantısını ekle. */
  menuyeEkle: boolean;
  /** Doluysa sayfa bir blog yazısı. */
  post?: { date: string };
  /**
   * Ortak blokların arasına konacak bloklar — yeni yazıya "Yazı başlığı"
   * ve "Yazı metni" böyle geliyor. Varsayılan değerleri editör veriyor
   * (puck/), bu dosya Puck'ı bilmiyor.
   */
  nodes?: SiteNode[];
};

/**
 * Sayfa ekler. Ana sayfadaki ortak bloklar (menü, duyuru, alt bilgi) aynı
 * kimlikle kopyalanıyor; aradaki boşluk kullanıcının.
 *
 * Ortak bloklardaki "#bolum" bağlantıları "/#bolum" oluyor: o çapalar ana
 * sayfada. Olduğu gibi kopyalansaydı yeni sayfadaki menü, o sayfada
 * olmayan bir bölüme işaret ederdi. "/#bolum" ana sayfanın kendisinde de
 * aynı yere gidiyor, yani orijinal blok da aynı değişikliği alıyor.
 */
export function sayfaEkle(site: Site, yeni: YeniSayfa): Site {
  const sorun = slugSorunu(yeni.slug, site.pages.map((p) => p.slug));
  if (sorun) throw new Error(`${sorun}: "${yeni.slug}"`);

  const ana = anaSayfa(site) as Page;
  const capalar = new Set(
    ana.nodes
      .map((n) => (n.props as { anchorId?: unknown }).anchorId)
      .filter((a): a is string => typeof a === "string" && a.length > 0),
  );
  const ortakKimlik = new Set(
    ana.nodes.filter((n) => ORTAK_TIPLER.includes(n.type)).map((n) => `${n.type}\u0000${n.id}`),
  );
  const ortakMu = (n: SiteNode) => ortakKimlik.has(`${n.type}\u0000${n.id}`);
  const yol = sayfaYolu(yeni.slug);

  // Ana sayfanın ortak bloklarını hazırla: çapaları mutlak yola çevir,
  // istenirse menüye bağlantı ekle. Aynı props bütün kopyalara gidecek.
  const hazir = new Map<string, SiteNode>();
  for (const n of ana.nodes.filter(ortakMu)) {
    const props = kopyala(n.props);
    baglantilariGez(props, (l) => {
      if (l.href.length > 1 && l.href.startsWith("#") && capalar.has(l.href.slice(1))) {
        l.href = `/${l.href}`;
      }
    });
    if (yeni.menuyeEkle && MENU_TIPLERI.has(n.type) && Array.isArray(props.links)) {
      const links = props.links as Link[];
      if (!links.some((l) => l.href === yol)) links.push({ label: yeni.title, href: yol });
    }
    hazir.set(`${n.type}\u0000${n.id}`, { ...n, props });
  }

  const ust: SiteNode[] = [];
  const alt: SiteNode[] = [];
  for (const n of ana.nodes.filter(ortakMu)) {
    (n.type === "Footer" ? alt : ust).push(kopyala(hazir.get(`${n.type}\u0000${n.id}`) as SiteNode));
  }

  const sayfa: Page = {
    slug: yeni.slug,
    title: yeni.title,
    ...(yeni.description ? { description: yeni.description } : {}),
    ...(yeni.post ? { post: { date: yeni.post.date } } : {}),
    nodes: [...ust, ...kopyala(yeni.nodes ?? []), ...alt],
  };

  // Ortak blokların her kopyası (ana sayfa dahil) yeni props'u alıyor.
  const pages = site.pages.map((p) => ({
    ...p,
    nodes: p.nodes.map((n) => {
      const h = hazir.get(`${n.type}\u0000${n.id}`);
      return h ? kopyala(h) : n;
    }),
  }));
  return { ...site, pages: [...pages, sayfa] };
}

/** Sayfalar panelinin değiştirebildiği alanlar. Verilmeyen alan olduğu gibi kalır. */
export type SayfaDegisikligi = {
  title?: string;
  slug?: string;
  description?: string;
  seoTitle?: string;
  ogImage?: string;
  noindex?: boolean;
  /** Blog yazısı mı; undefined verilirse sayfa yazı olmaktan çıkar. */
  post?: { date: string };
};

/** Anahtarı verilip boş bırakılınca silinen isteğe bağlı alanlar. */
const SILINEBILIR = ["description", "seoTitle", "ogImage", "noindex", "post"] as const;

/**
 * Sayfanın adını, adresini, açıklamasını ya da arama ve paylaşım
 * ayarlarını değiştirir.
 *
 * Adres değişince sitedeki her bağlantı yeni adrese taşınıyor; menüdeki
 * yazısı sayfanın eski adıyla aynıysa o da yeni adı alıyor. Yoksa
 * "/hizmetler" "/hizmetlerimiz" olunca menü sessizce 404'e giderdi.
 */
export function sayfaGuncelle(
  site: Site,
  slug: string,
  degisen: SayfaDegisikligi,
): Site {
  const eski = sayfaBul(site, slug);
  if (!eski) return site;
  const yeniSlug = slug === ANA_SAYFA ? ANA_SAYFA : (degisen.slug ?? slug);
  if (yeniSlug !== slug) {
    const sorun = slugSorunu(
      yeniSlug,
      site.pages.filter((p) => p.slug !== slug).map((p) => p.slug),
    );
    if (sorun) throw new Error(`${sorun}: "${yeniSlug}"`);
  }
  const yeniBaslik = degisen.title ?? eski.title;
  const eskiYol = sayfaYolu(slug);
  const yeniYol = sayfaYolu(yeniSlug);

  const pages = site.pages.map((p) => {
    const nodes =
      yeniSlug === slug && yeniBaslik === eski.title
        ? p.nodes
        : p.nodes.map((n) => {
            const props = kopyala(n.props);
            let degisti = false;
            baglantilariGez(props, (l) => {
              if (!sayfayaGider(l.href, eskiYol) || (eskiYol === "/" && l.href.startsWith("/#"))) return;
              if (typeof l.label === "string" && l.label === eski.title && yeniBaslik !== eski.title) {
                l.label = yeniBaslik;
                degisti = true;
              }
              if (yeniYol !== eskiYol) {
                l.href = yeniYol + l.href.slice(eskiYol.length);
                degisti = true;
              }
            });
            // Yazı metnindeki bağlantılar da yeni adrese gitsin.
            if (yeniYol !== eskiYol && typeof props.body === "string") {
              const body = metinBaglantilariniCevir(props.body, (href) =>
                sayfayaGider(href, eskiYol) && !(eskiYol === "/" && href.startsWith("/#"))
                  ? yeniYol + href.slice(eskiYol.length)
                  : href,
              );
              if (body !== props.body) {
                props.body = body;
                degisti = true;
              }
            }
            return degisti ? { ...n, props } : n;
          });
    if (p.slug !== slug) return nodes === p.nodes ? p : { ...p, nodes };
    // Anahtar verildiyse boş değer de geçerli: açıklamayı silmek böyle.
    const secenekler: Partial<Page> = {};
    for (const alan of SILINEBILIR) {
      const deger = alan in degisen ? degisen[alan] : p[alan];
      (secenekler as Record<string, unknown>)[alan] =
        typeof deger === "string" ? deger.trim() || undefined : deger || undefined;
    }
    return { ...p, slug: yeniSlug, title: yeniBaslik, ...secenekler, nodes };
  });
  return { ...site, pages: pages.map(temizle) };
}

/**
 * Ayrılmış bir adresle kaydedilmiş sayfaları ("index", "404"…) boş bir
 * adrese taşır; sitedeki bağlantılar sayfaGuncelle ile yeni adrese gider.
 * Şemadan ÖNCE, ham veri üzerinde çalışıyor (lib/schema.ts): adres
 * listesi sonradan genişlediğinde eski kayıtlar şemadan düşmesin.
 *
 * Şekli tanınmayan girdi olduğu gibi döner; hatayı şema versin.
 */
export function ayrilmisAdresleriTasi(ham: unknown): unknown {
  const site = ham as Site;
  if (!site || typeof site !== "object" || !Array.isArray(site.pages)) return ham;
  const tasinacak = site.pages
    .map((p) => (p && typeof p === "object" ? p.slug : undefined))
    .filter(
      (slug): slug is string =>
        typeof slug === "string" && slug !== ANA_SAYFA && slugSorunu(slug) === "pageSlugReserved",
    );
  if (!tasinacak.length) return ham;
  try {
    let sonuc = site;
    for (const slug of tasinacak) {
      sonuc = sayfaGuncelle(sonuc, slug, { slug: bosSlug(sonuc, `${slug}-sayfa`) });
    }
    return sonuc;
  } catch {
    return ham;
  }
}

/** Değeri undefined olan isteğe bağlı anahtarları kaydetmeyelim. */
function temizle(p: Page): Page {
  if (SILINEBILIR.every((alan) => p[alan] !== undefined || !(alan in p))) return p;
  const geri = { ...p } as Record<string, unknown>;
  for (const alan of SILINEBILIR) if (geri[alan] === undefined) delete geri[alan];
  return geri as Page;
}

/**
 * Sayfayı siler. Ana sayfa silinemez.
 *
 * Menü ve alt bilgi listelerindeki o sayfaya giden bağlantılar da
 * çıkarılıyor. Yalnızca etiket ve adresten oluşan öğeler: bir kartın
 * ({ title, text, label, href … }) bağlantısı yüzünden bütün içeriği
 * gitmesin. Tek bağlantı taşıyan alanlara (düğme, kart) dokunulmuyor:
 * onları editör ölü bağlantı olarak gösteriyor, kullanıcı kendisi seçer.
 *
 * Yazı metnindeki ("body") o sayfaya giden Markdown bağlantıları düz
 * metne dönüyor: "[ekibimiz](/ekip)" → "ekibimiz". Editör yazı metninin
 * içine bakmıyor; bırakılsalar kimse görmeden yayına gidiyorlardı.
 */
export function sayfaSil(site: Site, slug: string): { site: Site; kaldirilan: number } {
  if (slug === ANA_SAYFA || !sayfaBul(site, slug)) return { site, kaldirilan: 0 };
  const yol = sayfaYolu(slug);
  // Ortak blokların her sayfadaki kopyası ayrı ayrı ayıklanıyor; kullanıcıya
  // bağlantı başına BİR kez söylemek için blok kimliğiyle sayılıyor.
  const kaldirilan = new Set<string>();

  const ayikla = (deger: unknown, blok: string): unknown => {
    if (Array.isArray(deger)) {
      return deger
        .filter((d) => {
          const git = yalinBaglanti(d) && sayfayaGider(d.href, yol);
          if (git) kaldirilan.add(`${blok}\u0000${d.label}\u0000${d.href}`);
          return !git;
        })
        .map((d) => ayikla(d, blok));
    }
    if (!deger || typeof deger !== "object") return deger;
    return Object.fromEntries(
      Object.entries(deger).map(([k, v]) => [
        k,
        k === "body" && typeof v === "string" ? metinBaglantilariniAyikla(v, blok) : ayikla(v, blok),
      ]),
    );
  };
  const metinBaglantilariniAyikla = (metin: string, blok: string): string =>
    metin.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (tam, yazi: string, href: string) => {
      if (!sayfayaGider(href, yol)) return tam;
      kaldirilan.add(`${blok}\u0000${yazi}\u0000${href}`);
      return yazi;
    });

  const pages = site.pages
    .filter((p) => p.slug !== slug)
    .map((p) => ({
      ...p,
      nodes: p.nodes.map((n) => ({
        ...n,
        props: ayikla(n.props, `${n.type}\u0000${n.id}`) as Record<string, unknown>,
      })),
    }));
  return { site: { ...site, pages }, kaldirilan: kaldirilan.size };
}

/** Sayfayı listede bir yukarı ya da aşağı taşır. Ana sayfa hep başta. */
export function sayfaTasi(site: Site, slug: string, yon: -1 | 1): Site {
  const i = site.pages.findIndex((p) => p.slug === slug);
  const j = i + yon;
  if (i < 0 || slug === ANA_SAYFA || j < 0 || j >= site.pages.length) return site;
  if (site.pages[j].slug === ANA_SAYFA) return site;
  const pages = [...site.pages];
  [pages[i], pages[j]] = [pages[j], pages[i]];
  return { ...site, pages };
}

/**
 * Önizleme için sayfanın blokları, sayfalar arası bağlantılar çevrilmiş.
 *
 * Studio'da site kökte değil: "/hakkimizda" studio'nun kendi adresine
 * gidip 404 veriyordu. Önizleme sayfaları bu yüzden bağlantıları kendi
 * adreslerine çeviriyor ("/preview/mimarlik/studyo",
 * "/preview/current?sayfa=studyo"). Bloklar ve indirilen proje bunu
 * görmüyor; orada site kökte ve adresler olduğu gibi çalışıyor.
 */
export function onizlemeDugumleri(
  site: Site,
  slug: string,
  adres: (hedefSlug: string, capa?: string) => string,
): SiteNode[] {
  const yollar = new Map(site.pages.map((p) => [sayfaYolu(p.slug), p.slug]));
  const cevir = (href: string): string => {
    if (!href.startsWith("/") || href.startsWith("//")) return href;
    const [yolKismi, capa] = href.split("#");
    const hedef = yollar.get(yolKismi.split("?")[0].replace(/(.)\/$/, "$1"));
    if (hedef === undefined) return href;
    // Aynı sayfanın bölümüne gitmek için sayfayı yeniden açmaya gerek yok.
    if (hedef === slug && capa) return `#${capa}`;
    return adres(hedef, capa || undefined);
  };
  const gez = (deger: unknown): unknown => {
    if (Array.isArray(deger)) return deger.map(gez);
    if (!deger || typeof deger !== "object") return deger;
    return Object.fromEntries(
      Object.entries(deger as Record<string, unknown>).map(([k, v]) => [
        k,
        (k === "href" || k === "logoHref") && typeof v === "string"
          ? cevir(v)
          : k === "body" && typeof v === "string"
            ? metinBaglantilariniCevir(v, cevir)
            : gez(v),
      ]),
    );
  };
  const sayfa = sayfaBul(site, slug);
  return (sayfa?.nodes ?? []).map((n) => {
    // Başlık logosu verisiz de ana sayfaya ("/") gidiyor; önizlemede o adres
    // studio'nun kendi ana sayfası olurdu. Varsayılan burada açıkça yazılıyor
    // ki öteki bağlantılar gibi önizleme adresine çevrilsin.
    const props =
      BASLIK_BLOKLARI.has(n.type) && !(typeof n.props.logoHref === "string" && n.props.logoHref.trim())
        ? { ...n.props, logoHref: "/" }
        : n.props;
    return { ...n, props: gez(props) as SiteNode["props"] };
  });
}

/** Logosu ana sayfaya giden bloklar (blocks/Header). */
const BASLIK_BLOKLARI = new Set(["HeaderMinimal", "HeaderSplit", "HeaderCentered"]);

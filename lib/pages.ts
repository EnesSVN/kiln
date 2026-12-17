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
import { yeniKimlik } from "./kimlik";
import {
  ANA_SAYFA,
  DIL_KODU,
  ORTAK_TIPLER,
  anaSayfa,
  ayniDildekiler,
  ceviriEsi,
  dilAnaSayfasi,
  dilBaglantilari,
  ikinciDil,
  ikinciDildeMi,
  sayfaAciklamasi,
  sayfaBasligi,
  sayfaDili,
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
  ayniDildekiler,
  ceviriEsi,
  dilAnaSayfasi,
  dilBaglantilari,
  ikinciDil,
  ikinciDildeMi,
  sayfaAciklamasi,
  sayfaBasligi,
  sayfaDili,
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
export function bosSlug(site: Site, baslik: string, taban = "sayfa", onEk = ""): string {
  const kok = `${onEk}${slugUret(baslik) || taban}`;
  const dolu = site.pages.map((p) => p.slug);
  const kod = ikinciDil(site.meta);
  if (!slugSorunu(kok, dolu, kod)) return kok;
  for (let i = 2; ; i += 1) {
    const aday = `${kok}-${i}`;
    if (!slugSorunu(aday, dolu, kod)) return aday;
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
  const sorun = slugSorunu(yeni.slug, site.pages.map((p) => p.slug), ikinciDil(site.meta));
  if (sorun) throw new Error(`${sorun}: "${yeni.slug}"`);

  // Ortak bloklar sayfanın kendi dilinin ana sayfasından: İngilizce sayfaya
  // İngilizce menü gelsin.
  const ana = (sayfaBul(site, dilAnaSayfasi(yeni.slug, site.meta)) ?? anaSayfa(site)) as Page;
  const anaYol = sayfaYolu(ana.slug);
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
        l.href = `${anaYol}${l.href}`;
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
  const kod = ikinciDil(site.meta);
  // İki dilin ana sayfalarının adresi sabit: ikincisininki dilin kodu.
  const yeniSlug = slug === ANA_SAYFA || slug === kod ? slug : (degisen.slug ?? slug);
  if (yeniSlug !== slug) {
    const sorun = slugSorunu(
      yeniSlug,
      site.pages.filter((p) => p.slug !== slug).map((p) => p.slug),
      kod,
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
    if (p.slug !== slug) {
      // Çevirinin bağı da yeni adrese taşınıyor.
      const bag = yeniSlug !== slug && p.translationOf === slug ? { translationOf: yeniSlug } : null;
      return nodes === p.nodes && !bag ? p : { ...p, ...bag, nodes };
    }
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
        typeof slug === "string" &&
        slug !== ANA_SAYFA &&
        slugSorunu(slug, [], ikinciDil(site.meta)) === "pageSlugReserved",
    );
  if (!tasinacak.length) return ham;
  try {
    let sonuc = site;
    const kod = ikinciDil(site.meta);
    for (const slug of tasinacak) {
      // "en/index" -> "en/index-sayfa": sayfa kendi dilinde kalıyor.
      const onEk = ikinciDildeMi(slug, kod) ? `${kod}/` : "";
      sonuc = sayfaGuncelle(sonuc, slug, { slug: bosSlug(sonuc, `${slug.slice(onEk.length)}-sayfa`, "sayfa", onEk) });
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
  // İkinci dilin ana sayfası da silinmiyor: o dil bütünüyle kaldırılıyor (ikinciDiliKapat).
  if (slug === ANA_SAYFA || slug === ikinciDil(site.meta) || !sayfaBul(site, slug)) {
    return { site, kaldirilan: 0 };
  }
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
      // Silinen sayfanın çevirisi bağsız kalıyor; aynı adresle açılacak yeni bir sayfaya bağlanmasın.
      ...(p.translationOf === slug ? { translationOf: undefined } : {}),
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
    // studio'nun kendi ana sayfası olurdu. İki dilli sitede sayfanın kendi
    // dilinin ana sayfası. Varsayılan burada açıkça yazılıyor
    // ki öteki bağlantılar gibi önizleme adresine çevrilsin.
    const props =
      BASLIK_BLOKLARI.has(n.type) && !(typeof n.props.logoHref === "string" && n.props.logoHref.trim())
        ? { ...n.props, logoHref: sayfaYolu(dilAnaSayfasi(slug, site.meta)) }
        : n.props;
    return { ...n, props: gez(props) as SiteNode["props"] };
  });
}

/** Logosu ana sayfaya giden bloklar (blocks/Header). */
const BASLIK_BLOKLARI = new Set(["HeaderMinimal", "HeaderSplit", "HeaderCentered"]);

/* ---------------------------------------------------------- iki dil */

/** Üst menü ve duyuru: dil seçici bunlardan sonra konuyor. */
const UST_TIPLER = new Set(["Announcement", ...MENU_TIPLERI]);

/**
 * Blokları yeni kimliklerle kopyalar. Kimlik ve tip aynı kalsaydı iki dilin
 * blokları ortak blok sayılıp birbirine yazılırdı (sayfaDugumleriniYaz):
 * İngilizce menüyü düzelten kullanıcı Türkçesini de değiştirirdi.
 * Aynı kaynak kimliğe aynı yeni kimlik veriliyor; bir dilin kendi ortak
 * blokları kendi aralarında ortak kalıyor.
 */
function kimlikleriYenile(
  nodes: SiteNode[],
  harita: Map<string, string>,
  kimlik: (tip: string) => string,
): SiteNode[] {
  return nodes.map((n) => {
    const anahtar = `${n.type}\u0000${n.id}`;
    if (!harita.has(anahtar)) harita.set(anahtar, kimlik(n.type));
    return { ...kopyala(n), id: harita.get(anahtar) as string };
  });
}

const varsayilanKimlik = (tip: string) => `${tip}-${yeniKimlik()}`;

/**
 * İkinci dildeki sayfaların, çevirisi olan birincil sayfalara giden
 * bağlantılarını çeviriye çevirir: İngilizce menüdeki "/hakkimizda",
 * "/en/about" olur. Çevirisi olmayan sayfaya giden bağlantı olduğu gibi
 * kalıyor (Türkçe sayfaya gidiyor); editör onu ayrıca göstermiyor.
 */
export function ikinciDilBaglantilariniGuncelle(site: Site): Site {
  const kod = ikinciDil(site.meta);
  if (!kod) return site;
  const esler = new Map<string, string>();
  for (const p of site.pages) {
    if (ikinciDildeMi(p.slug, kod)) continue;
    const es = ceviriEsi(site.pages, p.slug, site.meta);
    if (es !== null) esler.set(sayfaYolu(p.slug), sayfaYolu(es));
  }
  if (!esler.size) return site;
  const cevir = (href: string): string => {
    if (!href.startsWith("/") || href.startsWith("//")) return href;
    const kes = href.search(/[?#]/);
    const yol = kes === -1 ? href : href.slice(0, kes);
    const hedef = esler.get(yol);
    return hedef === undefined ? href : hedef + (kes === -1 ? "" : href.slice(kes));
  };
  let degisti = false;
  const pages = site.pages.map((p) => {
    if (!ikinciDildeMi(p.slug, kod)) return p;
    const nodes = p.nodes.map((n) => {
      const props = kopyala(n.props);
      let bu = false;
      baglantilariGez(props, (l) => {
        const yeni = cevir(l.href);
        if (yeni !== l.href) {
          l.href = yeni;
          bu = true;
        }
      });
      if (typeof props.logoHref === "string" && cevir(props.logoHref) !== props.logoHref) {
        props.logoHref = cevir(props.logoHref);
        bu = true;
      }
      if (typeof props.body === "string") {
        const body = metinBaglantilariniCevir(props.body, cevir);
        if (body !== props.body) {
          props.body = body;
          bu = true;
        }
      }
      if (!bu) return n;
      degisti = true;
      return { ...n, props };
    });
    return { ...p, nodes };
  });
  return degisti ? { ...site, pages } : site;
}

export type IkinciDilSecenekleri = {
  /**
   * Dil seçici bloğu (varsayılan değerleriyle; editör Puck'tan veriyor).
   * Verilirse sitenin dilindeki sayfalarda menünün altına ortak blok
   * olarak konuyor, ikinci dilin ana sayfasına da kopyası gidiyor.
   */
  dilSecici?: SiteNode;
  /** Yeni blok kimliği üretir; testler sabit kimlik veriyor. */
  kimlik?: (tip: string) => string;
};

/**
 * Siteye ikinci dil ekler: o dilin ana sayfası ("/en") birincil ana
 * sayfanın kopyası olarak açılıyor, metinler kullanıcının çevirisini
 * bekliyor. Başlığı (logo) o dilin ana sayfasına gidiyor.
 *
 * Kod geçersizse, sitenin diliyle aynıysa ya da o adreste zaten bir sayfa
 * varsa hata fırlatır (anahtarı editör çeviriyor).
 */
export function ikinciDiliAc(site: Site, kod: string, secenek: IkinciDilSecenekleri = {}): Site {
  if (!DIL_KODU.test(kod) || !ikinciDil({ ...site.meta, altLang: kod })) {
    throw new Error("altLangInvalid");
  }
  if (ikinciDil(site.meta)) throw new Error("altLangExists");
  if (site.pages.some((p) => ikinciDildeMi(p.slug, kod))) throw new Error("altLangTaken");
  const kimlik = secenek.kimlik ?? varsayilanKimlik;

  // 1. Dil seçici, sitenin dilindeki her sayfaya aynı kimlikle (ortak blok).
  let pages = site.pages;
  if (secenek.dilSecici && !site.pages.some((p) => p.nodes.some((n) => n.type === "LanguageSwitch"))) {
    const secici = secenek.dilSecici;
    pages = pages.map((p) => {
      const sonUst = p.nodes.reduce((son, n, i) => (UST_TIPLER.has(n.type) ? i : son), -1);
      const nodes = [...p.nodes];
      nodes.splice(sonUst + 1, 0, kopyala(secici));
      return { ...p, nodes };
    });
  }

  // 2. İkinci dilin ana sayfası: birincilin kopyası, yeni kimliklerle.
  const ana = (pages.find((p) => p.slug === ANA_SAYFA) ?? pages[0]) as Page;
  const yol = sayfaYolu(kod);
  const nodes = kimlikleriYenile(ana.nodes, new Map(), kimlik).map((n) => {
    // Sayfanın kendi bölümlerine giden "/#bolum" bağlantıları "/en#bolum".
    const props = n.props;
    baglantilariGez(props, (l) => {
      if (l.href === "/") l.href = yol;
      else if (l.href.startsWith("/#")) l.href = `${yol}${l.href.slice(1)}`;
    });
    if (BASLIK_BLOKLARI.has(n.type)) {
      const logo = typeof props.logoHref === "string" ? props.logoHref.trim() : "";
      if (!logo || logo === "/") props.logoHref = yol;
    }
    return n;
  });
  const { description, seoTitle, ogImage } = ana;
  const ikinci: Page = {
    slug: kod,
    title: ana.title,
    ...(description ? { description } : {}),
    ...(seoTitle ? { seoTitle } : {}),
    ...(ogImage ? { ogImage } : {}),
    nodes,
  };
  const birincilIndeks = pages.indexOf(ana);
  return {
    ...site,
    meta: { ...site.meta, altLang: kod },
    pages: [...pages.slice(0, birincilIndeks + 1), ikinci, ...pages.slice(birincilIndeks + 1)],
  };
}

/**
 * İkinci dili kaldırır: o dilin bütün sayfaları gidiyor, dil seçici
 * bloklar da (tek dilli sitede gösterecekleri bir şey yok).
 */
export function ikinciDiliKapat(site: Site): Site {
  const kod = ikinciDil(site.meta);
  const { altLang: _eski, ...meta } = site.meta;
  const pages = site.pages
    .filter((p) => !ikinciDildeMi(p.slug, kod))
    .map((p) => {
      const nodes = p.nodes.filter((n) => n.type !== "LanguageSwitch");
      const { translationOf: _bag, ...geri } = p;
      return nodes.length === p.nodes.length && _bag === undefined ? p : { ...geri, nodes };
    });
  return { ...site, meta, pages };
}

/**
 * Sitenin dilindeki bir sayfanın ikinci dilde çevirisini açar: içerik
 * kopyalanıyor (yeni kimliklerle), menü ve alt bilgi ikinci dilin ana
 * sayfasındakiler oluyor. Adres "en/<adres>"; doluysa "-2" ekleniyor.
 * Yeni sayfanın adresi döner. Çevirisi zaten varsa o döner, site değişmez.
 */
export function ceviriOlustur(
  site: Site,
  slug: string,
  secenek: { kimlik?: (tip: string) => string } = {},
): { site: Site; slug: string } {
  const kod = ikinciDil(site.meta);
  const kaynak = sayfaBul(site, slug);
  if (!kod || !kaynak || ikinciDildeMi(slug, kod)) throw new Error("translationSource");
  const var_ = ceviriEsi(site.pages, slug, site.meta);
  if (var_ !== null) return { site, slug: var_ };
  if (slug === ANA_SAYFA) throw new Error("translationSource");
  const kimlik = secenek.kimlik ?? varsayilanKimlik;

  const ikinciAna = sayfaBul(site, kod);
  const birincilAna = anaSayfa(site) as Page;
  // Birincil ana sayfanın ortak blokları -> ikinci dilin ana sayfasındaki
  // karşılıkları (aynı tip, aynı sıradaki). Bulunamayan blok kopyalanıyor.
  const ortakKarsilik = new Map<string, SiteNode>();
  if (ikinciAna) {
    const sira = (nodes: SiteNode[], tip: string) => nodes.filter((n) => n.type === tip);
    for (const tip of ORTAK_TIPLER) {
      const b = sira(birincilAna.nodes, tip);
      const i = sira(ikinciAna.nodes, tip);
      b.forEach((n, k) => {
        if (i[k]) ortakKarsilik.set(`${n.type}\u0000${n.id}`, i[k]);
      });
    }
  }
  const harita = new Map<string, string>();
  const nodes = kaynak.nodes.map((n) => {
    const es = ortakKarsilik.get(`${n.type}\u0000${n.id}`);
    return es ? kopyala(es) : kimlikleriYenile([n], harita, kimlik)[0];
  });

  const yeniSlug = bosSlug(site, slug, "sayfa", `${kod}/`);
  const { description, seoTitle, ogImage, post, noindex } = kaynak;
  const sayfa: Page = {
    slug: yeniSlug,
    title: kaynak.title,
    ...(description ? { description } : {}),
    ...(seoTitle ? { seoTitle } : {}),
    ...(ogImage ? { ogImage } : {}),
    ...(noindex ? { noindex } : {}),
    ...(post ? { post: { ...post } } : {}),
    translationOf: slug,
    nodes,
  };
  // İkinci dilin sayfalarının sonuna, dil sırası korunsun diye.
  const sonIkinci = site.pages.reduce((son, p, i) => (ikinciDildeMi(p.slug, kod) ? i : son), -1);
  const pages = [...site.pages];
  pages.splice(sonIkinci === -1 ? pages.length : sonIkinci + 1, 0, sayfa);
  return { site: ikinciDilBaglantilariniGuncelle({ ...site, pages }), slug: yeniSlug };
}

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
import { newId } from "./kimlik";
import {
  HOME_PAGE,
  LANG_CODE,
  SHARED_TYPES,
  homePage,
  sameLangPages,
  translationPeer,
  langHomePage,
  langLinks,
  secondLang,
  isInSecondLang,
  pageDescription,
  pageTitle,
  pageLang,
  pageImage,
  pagePath,
  slugIssue,
  makeSlug,
  allNodes,
} from "./pages-core.mjs";
import type { Link, Page, Site, SiteNode } from "./types";

export {
  HOME_PAGE,
  homePage,
  sameLangPages,
  translationPeer,
  langHomePage,
  langLinks,
  secondLang,
  isInSecondLang,
  pageDescription,
  pageTitle,
  pageLang,
  pageImage,
  pagePath,
  slugIssue,
  makeSlug,
  allNodes,
};

/** Üst menü blokları — yeni sayfanın bağlantısı bunların `links`'ine eklenir. */
const MENU_TYPES = new Set(["HeaderMinimal", "HeaderCentered", "HeaderSplit"]);

const copyFile = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export function findPage(site: Site, slug: string): Page | undefined {
  return site.pages.find((p) => p.slug === slug);
}

/** Aynı kimlik ve tipte blok başka bir sayfada da var mı? */
export function isShared(site: Site, id: string, activeSlug: string): boolean {
  const home = site.pages.find((p) => p.slug === activeSlug)?.nodes.find((n) => n.id === id);
  if (!home) return false;
  return site.pages.some(
    (p) => p.slug !== activeSlug && p.nodes.some((n) => n.id === id && n.type === home.type),
  );
}

/**
 * Bir sayfanın bloklarını yazar ve ortak blokları öteki sayfalara taşır.
 *
 * Eşleşme kimlik VE tip: yalnızca kimlik yetmez, elle yazılmış iki
 * sayfada tesadüfen aynı kimlik farklı bloklara verilmiş olabilir.
 */
export function writePageNodes(site: Site, slug: string, nodes: SiteNode[]): Site {
  const key = (n: SiteNode) => `${n.type}\u0000${n.id}`;
  const updated = new Map(nodes.map((n) => [key(n), n]));

  const pages = site.pages.map((p) => {
    if (p.slug === slug) return { ...p, nodes };
    let changed = false;
    const current = p.nodes.map((n) => {
      const sourceText = updated.get(key(n));
      if (!sourceText || JSON.stringify(sourceText.props) === JSON.stringify(n.props)) return n;
      changed = true;
      return { ...n, props: copyFile(sourceText.props) };
    });
    return changed ? { ...p, nodes: current } : p;
  });
  return { ...site, pages };
}

/**
 * Yazı metnindeki ("body") Markdown bağlantılarının adreslerini çevirir:
 * "[metin](/adres)". Desen lib/rich-text.ts'teki bağlantı deseniyle aynı.
 */
export function translateTextLinks(text: string, translate: (href: string) => string): string {
  return text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, href: string) => `[${label}](${translate(href)})`);
}

/** Adres taşıyan nesne: menü bağlantısı, düğme, hizmet kartı, logo… */
type WithPath = { href: string; label?: unknown };

/**
 * Bir değerdeki adres taşıyan nesneler — yerinde gezer.
 *
 * Etiketi olmayanlar da dahil: hizmet kartının ve logo şeridinin
 * bağlantısı { title, href } ya da { image, href } biçiminde. Yalnızca
 * { label, href } aranınca sayfa yeniden adlandırıldığında bu bağlantılar
 * eski adreste kalıyordu.
 */
function walkLinks(value: unknown, visit: (l: WithPath) => void): void {
  if (Array.isArray(value)) return value.forEach((d) => walkLinks(d, visit));
  if (!value || typeof value !== "object") return;
  const o = value as Record<string, unknown>;
  if (typeof o.href === "string") visit(o as WithPath);
  Object.values(o).forEach((d) => walkLinks(d, visit));
}

/** Yalnızca etiket ve adresten oluşan liste öğesi (menü, alt bilgi). */
function bareLink(d: unknown): d is Link {
  if (!d || typeof d !== "object" || Array.isArray(d)) return false;
  const o = d as Record<string, unknown>;
  return (
    typeof o.label === "string" &&
    typeof o.href === "string" &&
    Object.keys(o).every((k) => k === "label" || k === "href")
  );
}

/** Sayfaya giden adres mi: "/hakkimizda" ya da "/hakkimizda#ekip". */
function pointsToPage(href: string, path: string): boolean {
  return href === path || href.startsWith(`${path}#`) || (path === "/" && href.startsWith("/#"));
}

/**
 * Yeni bir sayfa için kullanılabilir adres: "yeni-sayfa", "yeni-sayfa-2"…
 * Başlık slug'a çevrilemiyorsa (yalnızca simge) "sayfa" tabanı kullanılır.
 */
export function freeSlug(site: Site, title: string, baseLang = "sayfa", prefix = ""): string {
  const root = `${prefix}${makeSlug(title) || baseLang}`;
  const filled = site.pages.map((p) => p.slug);
  const code = secondLang(site.meta);
  if (!slugIssue(root, filled, code)) return root;
  for (let i = 2; ; i += 1) {
    const candidate = `${root}-${i}`;
    if (!slugIssue(candidate, filled, code)) return candidate;
  }
}

export type NewPage = {
  title: string;
  slug: string;
  description?: string;
  /** Üst menülere bu sayfanın bağlantısını ekle. */
  addToMenu: boolean;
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
export function addPage(site: Site, updated: NewPage): Site {
  const issue = slugIssue(updated.slug, site.pages.map((p) => p.slug), secondLang(site.meta));
  if (issue) throw new Error(`${issue}: "${updated.slug}"`);

  // Ortak bloklar sayfanın kendi dilinin ana sayfasından: İngilizce sayfaya
  // İngilizce menü gelsin.
  const home = (findPage(site, langHomePage(updated.slug, site.meta)) ?? homePage(site)) as Page;
  const homePath = pagePath(home.slug);
  const anchors = new Set(
    home.nodes
      .map((n) => (n.props as { anchorId?: unknown }).anchorId)
      .filter((a): a is string => typeof a === "string" && a.length > 0),
  );
  const sharedId = new Set(
    home.nodes.filter((n) => SHARED_TYPES.includes(n.type)).map((n) => `${n.type}\u0000${n.id}`),
  );
  const isSharedType = (n: SiteNode) => sharedId.has(`${n.type}\u0000${n.id}`);
  const path = pagePath(updated.slug);

  // Ana sayfanın ortak bloklarını hazırla: çapaları mutlak yola çevir,
  // istenirse menüye bağlantı ekle. Aynı props bütün kopyalara gidecek.
  const ready = new Map<string, SiteNode>();
  for (const n of home.nodes.filter(isSharedType)) {
    const props = copyFile(n.props);
    walkLinks(props, (l) => {
      if (l.href.length > 1 && l.href.startsWith("#") && anchors.has(l.href.slice(1))) {
        l.href = `${homePath}${l.href}`;
      }
    });
    if (updated.addToMenu && MENU_TYPES.has(n.type) && Array.isArray(props.links)) {
      const links = props.links as Link[];
      if (!links.some((l) => l.href === path)) links.push({ label: updated.title, href: path });
    }
    ready.set(`${n.type}\u0000${n.id}`, { ...n, props });
  }

  const max: SiteNode[] = [];
  const alt: SiteNode[] = [];
  for (const n of home.nodes.filter(isSharedType)) {
    (n.type === "Footer" ? alt : max).push(copyFile(ready.get(`${n.type}\u0000${n.id}`) as SiteNode));
  }

  const page: Page = {
    slug: updated.slug,
    title: updated.title,
    ...(updated.description ? { description: updated.description } : {}),
    ...(updated.post ? { post: { date: updated.post.date } } : {}),
    nodes: [...max, ...copyFile(updated.nodes ?? []), ...alt],
  };

  // Ortak blokların her kopyası (ana sayfa dahil) yeni props'u alıyor.
  const pages = site.pages.map((p) => ({
    ...p,
    nodes: p.nodes.map((n) => {
      const h = ready.get(`${n.type}\u0000${n.id}`);
      return h ? copyFile(h) : n;
    }),
  }));
  return { ...site, pages: [...pages, page] };
}

/** Sayfalar panelinin değiştirebildiği alanlar. Verilmeyen alan olduğu gibi kalır. */
export type PageChange = {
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
const REMOVABLE = ["description", "seoTitle", "ogImage", "noindex", "post"] as const;

/**
 * Sayfanın adını, adresini, açıklamasını ya da arama ve paylaşım
 * ayarlarını değiştirir.
 *
 * Adres değişince sitedeki her bağlantı yeni adrese taşınıyor; menüdeki
 * yazısı sayfanın eski adıyla aynıysa o da yeni adı alıyor. Yoksa
 * "/hizmetler" "/hizmetlerimiz" olunca menü sessizce 404'e giderdi.
 */
export function updatePage(
  site: Site,
  slug: string,
  modified: PageChange,
): Site {
  const old = findPage(site, slug);
  if (!old) return site;
  const code = secondLang(site.meta);
  // İki dilin ana sayfalarının adresi sabit: ikincisininki dilin kodu.
  const newSlug = slug === HOME_PAGE || slug === code ? slug : (modified.slug ?? slug);
  if (newSlug !== slug) {
    const issue = slugIssue(
      newSlug,
      site.pages.filter((p) => p.slug !== slug).map((p) => p.slug),
      code,
    );
    if (issue) throw new Error(`${issue}: "${newSlug}"`);
  }
  const newTitle = modified.title ?? old.title;
  const oldPath = pagePath(slug);
  const newPath = pagePath(newSlug);

  const pages = site.pages.map((p) => {
    const nodes =
      newSlug === slug && newTitle === old.title
        ? p.nodes
        : p.nodes.map((n) => {
            const props = copyFile(n.props);
            let changed = false;
            walkLinks(props, (l) => {
              if (!pointsToPage(l.href, oldPath) || (oldPath === "/" && l.href.startsWith("/#"))) return;
              if (typeof l.label === "string" && l.label === old.title && newTitle !== old.title) {
                l.label = newTitle;
                changed = true;
              }
              if (newPath !== oldPath) {
                l.href = newPath + l.href.slice(oldPath.length);
                changed = true;
              }
            });
            // Yazı metnindeki bağlantılar da yeni adrese gitsin.
            if (newPath !== oldPath && typeof props.body === "string") {
              const body = translateTextLinks(props.body, (href) =>
                pointsToPage(href, oldPath) && !(oldPath === "/" && href.startsWith("/#"))
                  ? newPath + href.slice(oldPath.length)
                  : href,
              );
              if (body !== props.body) {
                props.body = body;
                changed = true;
              }
            }
            return changed ? { ...n, props } : n;
          });
    if (p.slug !== slug) {
      // Çevirinin bağı da yeni adrese taşınıyor.
      const bag = newSlug !== slug && p.translationOf === slug ? { translationOf: newSlug } : null;
      return nodes === p.nodes && !bag ? p : { ...p, ...bag, nodes };
    }
    // Anahtar verildiyse boş değer de geçerli: açıklamayı silmek böyle.
    const options: Partial<Page> = {};
    for (const field of REMOVABLE) {
      const value = field in modified ? modified[field] : p[field];
      (options as Record<string, unknown>)[field] =
        typeof value === "string" ? value.trim() || undefined : value || undefined;
    }
    return { ...p, slug: newSlug, title: newTitle, ...options, nodes };
  });
  return { ...site, pages: pages.map(clear) };
}

/**
 * Ayrılmış bir adresle kaydedilmiş sayfaları ("index", "404"…) boş bir
 * adrese taşır; sitedeki bağlantılar sayfaGuncelle ile yeni adrese gider.
 * Şemadan ÖNCE, ham veri üzerinde çalışıyor (lib/schema.ts): adres
 * listesi sonradan genişlediğinde eski kayıtlar şemadan düşmesin.
 *
 * Şekli tanınmayan girdi olduğu gibi döner; hatayı şema versin.
 */
export function moveReservedSlugs(raw: unknown): unknown {
  const site = raw as Site;
  if (!site || typeof site !== "object" || !Array.isArray(site.pages)) return raw;
  const toMove = site.pages
    .map((p) => (p && typeof p === "object" ? p.slug : undefined))
    .filter(
      (slug): slug is string =>
        typeof slug === "string" &&
        slug !== HOME_PAGE &&
        slugIssue(slug, [], secondLang(site.meta)) === "pageSlugReserved",
    );
  if (!toMove.length) return raw;
  try {
    let result = site;
    const code = secondLang(site.meta);
    for (const slug of toMove) {
      // "en/index" -> "en/index-sayfa": sayfa kendi dilinde kalıyor.
      const prefix = isInSecondLang(slug, code) ? `${code}/` : "";
      result = updatePage(result, slug, { slug: freeSlug(result, `${slug.slice(prefix.length)}-sayfa`, "sayfa", prefix) });
    }
    return result;
  } catch {
    return raw;
  }
}

/** Değeri undefined olan isteğe bağlı anahtarları kaydetmeyelim. */
function clear(p: Page): Page {
  if (REMOVABLE.every((field) => p[field] !== undefined || !(field in p))) return p;
  const back = { ...p } as Record<string, unknown>;
  for (const field of REMOVABLE) if (back[field] === undefined) delete back[field];
  return back as Page;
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
export function deletePage(site: Site, slug: string): { site: Site; removed: number } {
  // İkinci dilin ana sayfası da silinmiyor: o dil bütünüyle kaldırılıyor (ikinciDiliKapat).
  if (slug === HOME_PAGE || slug === secondLang(site.meta) || !findPage(site, slug)) {
    return { site, removed: 0 };
  }
  const path = pagePath(slug);
  // Ortak blokların her sayfadaki kopyası ayrı ayrı ayıklanıyor; kullanıcıya
  // bağlantı başına BİR kez söylemek için blok kimliğiyle sayılıyor.
  const removed = new Set<string>();

  const extract = (value: unknown, block: string): unknown => {
    if (Array.isArray(value)) {
      return value
        .filter((d) => {
          const goTo = bareLink(d) && pointsToPage(d.href, path);
          if (goTo) removed.add(`${block}\u0000${d.label}\u0000${d.href}`);
          return !goTo;
        })
        .map((d) => extract(d, block));
    }
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [
        k,
        k === "body" && typeof v === "string" ? stripTextLinks(v, block) : extract(v, block),
      ]),
    );
  };
  const stripTextLinks = (text: string, block: string): string =>
    text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (full, label: string, href: string) => {
      if (!pointsToPage(href, path)) return full;
      removed.add(`${block}\u0000${label}\u0000${href}`);
      return label;
    });

  const pages = site.pages
    .filter((p) => p.slug !== slug)
    .map((p) => ({
      ...p,
      // Silinen sayfanın çevirisi bağsız kalıyor; aynı adresle açılacak yeni bir sayfaya bağlanmasın.
      ...(p.translationOf === slug ? { translationOf: undefined } : {}),
      nodes: p.nodes.map((n) => ({
        ...n,
        props: extract(n.props, `${n.type}\u0000${n.id}`) as Record<string, unknown>,
      })),
    }));
  return { site: { ...site, pages }, removed: removed.size };
}

/** Sayfayı listede bir yukarı ya da aşağı taşır. Ana sayfa hep başta. */
export function movePage(site: Site, slug: string, direction: -1 | 1): Site {
  const i = site.pages.findIndex((p) => p.slug === slug);
  const j = i + direction;
  if (i < 0 || slug === HOME_PAGE || j < 0 || j >= site.pages.length) return site;
  if (site.pages[j].slug === HOME_PAGE) return site;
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
 * "/preview/current?page=studyo"). Bloklar ve indirilen proje bunu
 * görmüyor; orada site kökte ve adresler olduğu gibi çalışıyor.
 */
export function previewNodes(
  site: Site,
  slug: string,
  path: (targetSlug: string, anchor?: string) => string,
): SiteNode[] {
  const paths = new Map(site.pages.map((p) => [pagePath(p.slug), p.slug]));
  const translate = (href: string): string => {
    if (!href.startsWith("/") || href.startsWith("//")) return href;
    const [pathPart, anchor] = href.split("#");
    const target = paths.get(pathPart.split("?")[0].replace(/(.)\/$/, "$1"));
    if (target === undefined) return href;
    // Aynı sayfanın bölümüne gitmek için sayfayı yeniden açmaya gerek yok.
    if (target === slug && anchor) return `#${anchor}`;
    return path(target, anchor || undefined);
  };
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk);
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [
        k,
        (k === "href" || k === "logoHref") && typeof v === "string"
          ? translate(v)
          : k === "body" && typeof v === "string"
            ? translateTextLinks(v, translate)
            : walk(v),
      ]),
    );
  };
  const page = findPage(site, slug);
  return (page?.nodes ?? []).map((n) => {
    // Başlık logosu verisiz de ana sayfaya ("/") gidiyor; önizlemede o adres
    // studio'nun kendi ana sayfası olurdu. İki dilli sitede sayfanın kendi
    // dilinin ana sayfası. Varsayılan burada açıkça yazılıyor
    // ki öteki bağlantılar gibi önizleme adresine çevrilsin.
    const props =
      HEADER_BLOCKS.has(n.type) && !(typeof n.props.logoHref === "string" && n.props.logoHref.trim())
        ? { ...n.props, logoHref: pagePath(langHomePage(slug, site.meta)) }
        : n.props;
    return { ...n, props: walk(props) as SiteNode["props"] };
  });
}

/** Logosu ana sayfaya giden bloklar (blocks/Header). */
const HEADER_BLOCKS = new Set(["HeaderMinimal", "HeaderSplit", "HeaderCentered"]);

/* ---------------------------------------------------------- iki dil */

/** Üst menü ve duyuru: dil seçici bunlardan sonra konuyor. */
const TOP_TYPES = new Set(["Announcement", ...MENU_TYPES]);

/**
 * Blokları yeni kimliklerle kopyalar. Kimlik ve tip aynı kalsaydı iki dilin
 * blokları ortak blok sayılıp birbirine yazılırdı (sayfaDugumleriniYaz):
 * İngilizce menüyü düzelten kullanıcı Türkçesini de değiştirirdi.
 * Aynı kaynak kimliğe aynı yeni kimlik veriliyor; bir dilin kendi ortak
 * blokları kendi aralarında ortak kalıyor.
 */
function regenerateIds(
  nodes: SiteNode[],
  map: Map<string, string>,
  makeId: (type: string) => string,
): SiteNode[] {
  return nodes.map((n) => {
    const key = `${n.type}\u0000${n.id}`;
    if (!map.has(key)) map.set(key, makeId(n.type));
    return { ...copyFile(n), id: map.get(key) as string };
  });
}

const defaultId = (type: string) => `${type}-${newId()}`;

/**
 * İkinci dildeki sayfaların, çevirisi olan birincil sayfalara giden
 * bağlantılarını çeviriye çevirir: İngilizce menüdeki "/hakkimizda",
 * "/en/about" olur. Çevirisi olmayan sayfaya giden bağlantı olduğu gibi
 * kalıyor (Türkçe sayfaya gidiyor); editör onu ayrıca göstermiyor.
 */
export function updateSecondLangLinks(site: Site): Site {
  const code = secondLang(site.meta);
  if (!code) return site;
  const alternates = new Map<string, string>();
  for (const p of site.pages) {
    if (isInSecondLang(p.slug, code)) continue;
    const es = translationPeer(site.pages, p.slug, site.meta);
    if (es !== null) alternates.set(pagePath(p.slug), pagePath(es));
  }
  if (!alternates.size) return site;
  const translate = (href: string): string => {
    if (!href.startsWith("/") || href.startsWith("//")) return href;
    const cutAt = href.search(/[?#]/);
    const path = cutAt === -1 ? href : href.slice(0, cutAt);
    const target = alternates.get(path);
    return target === undefined ? href : target + (cutAt === -1 ? "" : href.slice(cutAt));
  };
  let changed = false;
  const pages = site.pages.map((p) => {
    if (!isInSecondLang(p.slug, code)) return p;
    const nodes = p.nodes.map((n) => {
      const props = copyFile(n.props);
      let bu = false;
      walkLinks(props, (l) => {
        const updated = translate(l.href);
        if (updated !== l.href) {
          l.href = updated;
          bu = true;
        }
      });
      if (typeof props.logoHref === "string" && translate(props.logoHref) !== props.logoHref) {
        props.logoHref = translate(props.logoHref);
        bu = true;
      }
      if (typeof props.body === "string") {
        const body = translateTextLinks(props.body, translate);
        if (body !== props.body) {
          props.body = body;
          bu = true;
        }
      }
      if (!bu) return n;
      changed = true;
      return { ...n, props };
    });
    return { ...p, nodes };
  });
  return changed ? { ...site, pages } : site;
}

export type SecondLangOptions = {
  /**
   * Dil seçici bloğu (varsayılan değerleriyle; editör Puck'tan veriyor).
   * Verilirse sitenin dilindeki sayfalarda menünün altına ortak blok
   * olarak konuyor, ikinci dilin ana sayfasına da kopyası gidiyor.
   */
  langPicker?: SiteNode;
  /** Yeni blok kimliği üretir; testler sabit kimlik veriyor. */
  makeId?: (type: string) => string;
};

/**
 * Siteye ikinci dil ekler: o dilin ana sayfası ("/en") birincil ana
 * sayfanın kopyası olarak açılıyor, metinler kullanıcının çevirisini
 * bekliyor. Başlığı (logo) o dilin ana sayfasına gidiyor.
 *
 * Kod geçersizse, sitenin diliyle aynıysa ya da o adreste zaten bir sayfa
 * varsa hata fırlatır (anahtarı editör çeviriyor).
 */
export function addSecondLang(site: Site, code: string, options: SecondLangOptions = {}): Site {
  if (!LANG_CODE.test(code) || !secondLang({ ...site.meta, altLang: code })) {
    throw new Error("altLangInvalid");
  }
  if (secondLang(site.meta)) throw new Error("altLangExists");
  if (site.pages.some((p) => isInSecondLang(p.slug, code))) throw new Error("altLangTaken");
  const makeId = options.makeId ?? defaultId;

  // 1. Dil seçici, sitenin dilindeki her sayfaya aynı kimlikle (ortak blok).
  let pages = site.pages;
  if (options.langPicker && !site.pages.some((p) => p.nodes.some((n) => n.type === "LanguageSwitch"))) {
    const selector = options.langPicker;
    pages = pages.map((p) => {
      const lastTop = p.nodes.reduce((last, n, i) => (TOP_TYPES.has(n.type) ? i : last), -1);
      const nodes = [...p.nodes];
      nodes.splice(lastTop + 1, 0, copyFile(selector));
      return { ...p, nodes };
    });
  }

  // 2. İkinci dilin ana sayfası: birincilin kopyası, yeni kimliklerle.
  const home = (pages.find((p) => p.slug === HOME_PAGE) ?? pages[0]) as Page;
  const path = pagePath(code);
  const nodes = regenerateIds(home.nodes, new Map(), makeId).map((n) => {
    // Sayfanın kendi bölümlerine giden "/#bolum" bağlantıları "/en#bolum".
    const props = n.props;
    walkLinks(props, (l) => {
      if (l.href === "/") l.href = path;
      else if (l.href.startsWith("/#")) l.href = `${path}${l.href.slice(1)}`;
    });
    if (HEADER_BLOCKS.has(n.type)) {
      const logo = typeof props.logoHref === "string" ? props.logoHref.trim() : "";
      if (!logo || logo === "/") props.logoHref = path;
    }
    return n;
  });
  const { description, seoTitle, ogImage } = home;
  const second: Page = {
    slug: code,
    title: home.title,
    ...(description ? { description } : {}),
    ...(seoTitle ? { seoTitle } : {}),
    ...(ogImage ? { ogImage } : {}),
    nodes,
  };
  const primaryIndex = pages.indexOf(home);
  return {
    ...site,
    meta: { ...site.meta, altLang: code },
    pages: [...pages.slice(0, primaryIndex + 1), second, ...pages.slice(primaryIndex + 1)],
  };
}

/**
 * İkinci dili kaldırır: o dilin bütün sayfaları gidiyor, dil seçici
 * bloklar da (tek dilli sitede gösterecekleri bir şey yok).
 */
export function removeSecondLang(site: Site): Site {
  const code = secondLang(site.meta);
  const { altLang: _oldFocus, ...meta } = site.meta;
  const pages = site.pages
    .filter((p) => !isInSecondLang(p.slug, code))
    .map((p) => {
      const nodes = p.nodes.filter((n) => n.type !== "LanguageSwitch");
      const { translationOf: _bag, ...back } = p;
      return nodes.length === p.nodes.length && _bag === undefined ? p : { ...back, nodes };
    });
  return { ...site, meta, pages };
}

/**
 * Sitenin dilindeki bir sayfanın ikinci dilde çevirisini açar: içerik
 * kopyalanıyor (yeni kimliklerle), menü ve alt bilgi ikinci dilin ana
 * sayfasındakiler oluyor. Adres "en/<adres>"; doluysa "-2" ekleniyor.
 * Yeni sayfanın adresi döner. Çevirisi zaten varsa o döner, site değişmez.
 */
export function createTranslation(
  site: Site,
  slug: string,
  options: { makeId?: (type: string) => string } = {},
): { site: Site; slug: string } {
  const code = secondLang(site.meta);
  const sourceText = findPage(site, slug);
  if (!code || !sourceText || isInSecondLang(slug, code)) throw new Error("translationSource");
  const present = translationPeer(site.pages, slug, site.meta);
  if (present !== null) return { site, slug: present };
  if (slug === HOME_PAGE) throw new Error("translationSource");
  const makeId = options.makeId ?? defaultId;

  const secondHome = findPage(site, code);
  const primaryHome = homePage(site) as Page;
  // Birincil ana sayfanın ortak blokları -> ikinci dilin ana sayfasındaki
  // karşılıkları (aynı tip, aynı sıradaki). Bulunamayan blok kopyalanıyor.
  const sharedCounterpart = new Map<string, SiteNode>();
  if (secondHome) {
    const order = (nodes: SiteNode[], type: string) => nodes.filter((n) => n.type === type);
    for (const type of SHARED_TYPES) {
      const b = order(primaryHome.nodes, type);
      const i = order(secondHome.nodes, type);
      b.forEach((n, k) => {
        if (i[k]) sharedCounterpart.set(`${n.type}\u0000${n.id}`, i[k]);
      });
    }
  }
  const map = new Map<string, string>();
  const nodes = sourceText.nodes.map((n) => {
    const es = sharedCounterpart.get(`${n.type}\u0000${n.id}`);
    return es ? copyFile(es) : regenerateIds([n], map, makeId)[0];
  });

  const newSlug = freeSlug(site, slug, "sayfa", `${code}/`);
  const { description, seoTitle, ogImage, post, noindex } = sourceText;
  const page: Page = {
    slug: newSlug,
    title: sourceText.title,
    ...(description ? { description } : {}),
    ...(seoTitle ? { seoTitle } : {}),
    ...(ogImage ? { ogImage } : {}),
    ...(noindex ? { noindex } : {}),
    ...(post ? { post: { ...post } } : {}),
    translationOf: slug,
    nodes,
  };
  // İkinci dilin sayfalarının sonuna, dil sırası korunsun diye.
  const lastSecond = site.pages.reduce((last, p, i) => (isInSecondLang(p.slug, code) ? i : last), -1);
  const pages = [...site.pages];
  pages.splice(lastSecond === -1 ? pages.length : lastSecond + 1, 0, page);
  return { site: updateSecondLangLinks({ ...site, pages }), slug: newSlug };
}

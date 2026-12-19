/**
 * Saf TypeScript tipleri. Burada runtime import YOK.
 *
 * Bu dosya bloklarla birlikte çıktı repo'suna gider, bu yüzden zod'a
 * dokunmaz. zod şemaları lib/schema.ts'te durur ve orada bu tiplere
 * uyduğu derleme zamanında kontrol edilir.
 */

/** Tek değer ya da kırılım noktası başına değer: 16 | { base: 16, md: 32 } */
export type Responsive<T> = T | { base: T; md?: T; lg?: T };

/** Sabit boşluk ölçeği. Keyfi değer yok — bkz. lib/responsive.ts */
export type Space = 0 | 4 | 8 | 12 | 16 | 24 | 32 | 48 | 64 | 96;

export type AnimationType =
  | "none"
  | "fade"
  | "slide-up"
  | "slide-left"
  | "scale"
  | "blur";

export type Animation = {
  type: AnimationType;
  duration: number;
  delay: number;
  trigger: "load" | "scroll";
  once: boolean;
  splitBy: "none" | "word" | "char";
  stagger: number;
};

/**
 * Render sırasında düğüm kimliği prop olarak geçilir (lib/render.tsx).
 * Puck `id`'yi kendisi yönettiği için blok PROP TİPİNE dahil edilmez —
 * sadece bileşenin imzasına eklenir.
 */
export type WithNodeId<T> = T & { id?: string };

/** alt zorunlu — alt metni olmayan görsel şemadan geçmez. */
export type Image = {
  src: string;
  alt: string;
  /**
   * Aynı görselin küçük sürümleri (400/800/1600). Studio'da yüklenen
   * fotoğraflarda dolu, adresle bağlanan ya da SVG olan görsellerde yok.
   * Media bunlardan srcset üretir; boşsa tek kaynakla davranır.
   */
  sources?: { w: number; src: string }[];
  /**
   * Odak noktası, yüzde olarak (0–100; 50/50 orta). Blok görseli kendi
   * oranına kestiğinde (object-cover) bu nokta görünür kalır. Yoksa orta.
   */
  focus?: { x: number; y: number };
};

/**
 * A block's "Appearance" settings (lib/appearance.ts). All optional; anything
 * not set comes from the theme. Older records have no such field and the
 * block looks as it always did.
 */
export type Appearance = {
  /** "surface" | "accent" | "inverted", or your own colour (#rrggbb). */
  background?: string;
  align?: "left" | "center" | "right";
  /** Corner radius in pixels (0–64). */
  radius?: number;
  /** Text size as a percentage of the theme's (50–200). */
  textScale?: number;
  /** Content width in pixels; 0 = edge to edge. */
  width?: number;
};

export type Link = { label: string; href: string };

/**
 * Dil seçicinin bir satırı. Render sayfalardan üretip yalnızca dil seçici
 * bloğuna veriyor; site.json'da durmuyor. Sayfanın öteki dilde çevirisi
 * yoksa adres o dilin ana sayfası.
 */
export type LanguageLink = { lang: string; href: string; current: boolean };

/** Boşluk yoğunluğu — blokların iç aralıklarını (--space) sürer. */
export type Density = "compact" | "normal" | "wide";

export type Tokens = {
  colors: {
    bg: string;
    fg: string;
    muted: string;
    primary: string;
    primaryFg: string;
    border: string;
  };
  font: { heading: string; body: string };
  scale: { h1: number; h2: number; h3: number; body: number };
  radius: number;
  spacing: Density;
};

export type Business = {
  name: string;
  phone?: string;
  address?: string;
  geo?: [number, number];
};

export type Meta = {
  title: string;
  description: string;
  /** Yayın adresi ("https://ornek.com"). Site haritası, kanonik adres ve paylaşım kartı. */
  url?: string;
  ogImage?: string;
  lang: string;
  /**
   * İkinci dil ("en"). Doluysa site iki dilli: o dilin sayfalarının adresi
   * dil koduyla başlıyor ("/en", "/en/about"), sayfalar birbirine
   * hreflang ile bağlanıyor. Boşsa site tek dilli.
   */
  altLang?: string;
  business?: Business;
};

/** DOM'daki Node ile karışmasın diye SiteNode. */
export type SiteNode = {
  id: string;
  type: string;
  props: Record<string, unknown>;
};

/**
 * Sitenin bir sayfası. slug "" ana sayfa ("/"), diğerleri "/slug".
 * title menüde ve sekme başlığında görünen ad; ana sayfanın sekme başlığı
 * ve açıklaması meta'dan geliyor.
 */
export type Page = {
  slug: string;
  title: string;
  description?: string;
  /**
   * Arama sonucunda ve sekmede görünen başlık. Boşsa "Sayfa | Site",
   * ana sayfada sitenin başlığı.
   */
  seoTitle?: string;
  /**
   * Bu sayfa paylaşılınca görünen görsel. Boşsa sitenin paylaşım görseli,
   * o da yoksa build sırasında sayfanın adıyla çizilen kart.
   */
  ogImage?: string;
  /** Arama motorları bu sayfayı listelemesin; site haritasına da girmez. */
  noindex?: boolean;
  /**
   * Doluysa sayfa bir blog yazısı: "Blog yazıları" bloğunda listelenir,
   * başlığı sayfanın adı, özeti açıklaması. Tarih YYYY-AA-GG.
   */
  post?: { date: string };
  /**
   * İkinci dildeki sayfada: çevirisi olduğu sayfanın adresi ("hakkimizda").
   * İki ana sayfa bu alan olmadan da birbirinin çevirisi sayılıyor.
   */
  translationOf?: string;
  nodes: SiteNode[];
};

/**
 * Blog listesinin bir satırı — yazı sayfalarından üretiliyor
 * (lib/posts.ts). Bloklar bunu Render'dan alıyor, site.json'da durmuyor.
 */
export type PostSummary = {
  slug: string;
  /** Yazının adresi: indirilen sitede "/yazi-adi". */
  href: string;
  title: string;
  /** YYYY-AA-GG */
  date: string;
  excerpt?: string;
  cover?: Image;
};

/**
 * Kullanıcının kendi yazdığı blok: tek bir .tsx dosyasının metni.
 * Bloğun tipi kaynaktaki `export default function Ad`.
 * İndirilen projede blocks/Custom/<Ad>.tsx olarak duruyor.
 */
export type CustomBlock = {
  name: string;
  source: string;
};

export type Site = {
  /** Kalıcı kimlik. Depolama bununla anahtarlanır — meta.title değişebilir. */
  id: string;
  /** 1. sürümde sayfa yoktu, bloklar doğrudan `nodes`'taydı. */
  version: 2;
  meta: Meta;
  tokens: Tokens;
  /** En az bir sayfa; tam olarak biri ana sayfa (slug ""). */
  pages: Page[];
  /**
   * Kilitli blokların kimlikleri — EDİTÖR durumu, site içeriği değil.
   *
   * props'a konsaydı indirilen content/site.json'a sızardı; oradaki her
   * satır kullanıcının sitesine ait olmalı. Bu yüzden ayrı alan ve export
   * sırasında siliniyor (lib/export-core.mjs).
   */
  locked?: string[];
  /**
   * Kendi blokların. İndirilen projede site.json'da değil,
   * blocks/Custom/ altında dosya olarak duruyor.
   */
  custom?: CustomBlock[];
};

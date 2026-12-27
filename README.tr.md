# Kiln

[![CI](https://github.com/EnesSVN/kiln/actions/workflows/ci.yml/badge.svg)](https://github.com/EnesSVN/kiln/actions/workflows/ci.yml)

Sürükle bırak, elle yazılmış gibi görünen bir Next.js repo'su indir.

[English](README.md)

<!-- TODO: /edit ekranında blok sürükleme + tema değiştirme + Projeyi indir
     akışını gösteren ~15 saniyelik GIF. docs/demo.gif olarak koyup buraya
     ekle: ![Kiln editörü](docs/demo.gif) -->

**Canlı demo:** [kiln-brown.vercel.app](https://kiln-brown.vercel.app) ·
[editörü](https://kiln-brown.vercel.app/edit) açıp bir proje indirin.

```bash
npm install
npm run dev
```

`/` landing · `/edit` editör · `/preview/kepenk` demo siteler

Node 22.22.2 ya da üstü, veya Node 24.15 ya da üstü gerekir (`.nvmrc` var).

---

## Neden

Site kurucuları çalışan siteler üretir ama çıktıları kendilerine aittir:
runtime, gömülü sınıf isimleri, kilitli şablonlar. Kiln'in çıktısında Kiln
yoktur.

> **The code you download is the exact code the studio runs.
> No transformation, no codegen, byte-for-byte.
> Only the comments follow your site's language.**

Bu bir slogan değil, test edilen bir iddia. `scripts/verify-export.mjs`
her koşuda zip'i açıp indirilen her blok ve `lib/` dosyasını studio'daki
kaynakla karşılaştırır (yeniden üretilen tek dosya `blocks/index.ts`: yalnızca
kullandığınız blokları listeler). Ardından `npm i && npm run build` çalıştırıp
build'in **uyarısız** geçtiğini doğrular.

Sitenin dili Türkçe değilse dosyalar kaynağın bayt bayt aynısıdır. Türkçe
bir sitede README ve kod yorumları Türkçe iner; denetim bu durumda iki
çıktıyı yorumlar atılmış halde karşılaştırır ve kodun tek karakterinin
değişmediğini doğrular. Çeviriler `scripts/comments.tr.txt` dosyasında.

```bash
npm run verify:export
```

CI aynı denetimi `main`'e her push'ta ve her pull request'te, Node 22 ve
24'te çalıştırır.

## Mimari

```
                 ┌──────────────┐
                 │  blocks/     │  saf React. Puck'tan HİÇBİR ŞEY import etmez.
                 │  lib/        │  resp(), Reveal, SplitText, render
                 └──────┬───────┘
                        │ aynı dosyalar, iki yöne
          ┌─────────────┴─────────────┐
          ▼                           ▼
   ┌─────────────┐            ┌───────────────┐
   │  puck/      │            │  template/    │  .tpl iskelet
   │  alan       │            │  package.json │
   │  tanımları  │            │  layout/page  │
   └──────┬──────┘            └───────┬───────┘
          │ ZIP'E GİTMEZ              │
          ▼                           ▼
     ┌─────────┐   site.json    ┌───────────┐
     │  /edit  │ ─────────────► │ lib/export│ ──► site.zip
     │  Puck   │                │  + jszip  │
     └─────────┘                └───────────┘
          │                           │
          ▼                           ▼
    localStorage              npm i && npm run dev
```

Veri akışı:

```
[edit]     Puck → onChange → Site → localStorage (500ms debounce)
[preview]  data/demos/*.json → generateStaticParams → SSR
[export]   generated/files.mjs + Site → JSZip → Blob → indir
```

Sunucu yok. API route yok. Veritabanı yok. Ayrıntılı anlatım
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)'de (İngilizce).

## Ne var

- **41 blok** — duyuru şeridi, 3 header, dil seçici, 3 hero, hakkımızda, hizmetler,
  özellikler, adımlar, galeri, video, carousel, önce-sonra kaydırıcısı,
  geri sayım, istatistikler, logo şeridi, ekip, fiyatlar, karşılaştırma
  tablosu, menü ve fiyat listesi, referanslar, SSS, blog yazıları, yazı
  başlığı, yazı metni, CTA, randevu, bülten kaydı, iletişim, saatler ve
  konum, WhatsApp düğmesi, footer, koleksiyon listesi ve içine başlık,
  metin, görsel ve buton konan sütunlar bloğu
- **Koleksiyonlar** — projeler, ürünler ya da kişiler gibi tipli listeler:
  alanları bir kez tanımlayın, girişleri doldurun, herhangi bir sayfada
  gösterin. İndirilen projede her giriş `content/collections/` altında kendi
  dosyasıdır; her koleksiyon `/<ad>.json` olarak da yayımlanır. İsterseniz
  her girişin `/<koleksiyon>/<giriş>` adresinde kendi sayfası olur
- **Denetlenen teslim** — indirilen projede `npm run check` var:
  `content/site.json` ve giriş dosyalarını `content/site.schema.json`'a göre
  denetler, her sorunu satırıyla söyler; README de yeni bir indirmenin elle
  yapılan değişiklikleri kaybetmeden git ile nasıl alınacağını anlatır
- **Blokları istediğiniz gibi değiştirin** — her blokta hazır seçenekli ve
  serbest değerli bir Görünüm grubu var (köşeler, yazı boyu, içerik
  genişliği, hiza, arka plan); görselli bloklarda görselin yeri ve biçimi
  seçiliyor; başlıklara logo görseli konuyor
- **Şemadan responsive** — `{base, md, lg}` yazarsınız, media query değil.
  Ölçek sabit; keyfi değer Tailwind'in derlemediği sınıf üretmesin diye
  en yakın basamağa yuvarlanır ve development'ta uyarı basar.
- **Tema paneli** — 6 renk, 8 Google fontundan seçilen bir başlık ve bir
  gövde fontu (next/font, CDN değil), 4 tipografi boyutu, radius, yoğunluk.
  Dört hazır tema.
- **0 KB animasyon** — scroll reveal ve kelime kelime beliren başlıklar
  saf CSS geçişiyle. Animasyon için **client bileşeni yok**: `Reveal` ve
  `SplitText` sunucuda çalışır, görünürlük tetiği `<body>` sonundaki ~15
  satırlık satır içi script. Ham HTML'de başlık kesintisiz durur.
- **Görsel yükleme** — dosya seçin ya da alana sürükleyin; tarayıcıda
  400/800/1600px sürümleri üretilip WebP'ye çevrilir. Studio'da görseller
  tarayıcının IndexedDB'sinde durur; birkaç fotoğraf depolama kotasını
  doldurmaz.
  **İndirdiğiniz repoda `public/images/` altında gerçek dosyadır** —
  çıktıda base64 yoktur (`verify:export` bunu denetler). Yüklenen
  fotoğraf editörde **kırpılabilir** (serbest, kare, 4:3, 3:2, 16:9, 3:4);
  her görsele, blok onu kendi oranına kestiğinde görünür kalacak bir
  **odak noktası** verilebilir.
- **İletişim formu** — JS'siz. Bloğun "Form gönderim adresi" alanına bir
  form servisinin ya da kendi sunucunuzun adresini yazarsanız (örneğin
  hesap açmadan çalışan ücretsiz [FormSubmit](https://formsubmit.co):
  `https://formsubmit.co/siz@alanadiniz.com`) mesajlar oraya gider. Alan
  boşsa form ziyaretçinin e-posta uygulamasını açar; telefonlarda ve web
  postası kullananlarda bu çoğu zaman çalışmaz, o yüzden adresi doldurun.
- **Çok sayfa** — Sayfalar panelinden sayfa ekleyin, adını ya da adresini
  değiştirin, sıralayın, silin. Üst menü, duyuru şeridi ve alt bilgi her
  sayfada aynı: birinde yaptığınız değişiklik hepsinde görünür. Yeni sayfa
  doğrudan menüye eklenebilir; adresi değişen sayfaya giden bağlantılar da
  değişir. İndirilen projede her sayfa kendi adresinde.
- **İki dil** — Site bilgileri panelinden ikinci bir dil seçin; site o
  dilin ana sayfasını `/en` (ya da seçtiğiniz kod) adresinde alır. Her
  sayfanın çevirisi Sayfalar panelinden açılır (`/en/about`). Dil seçici
  bloğu her sayfayı öteki dildeki hâline, yoksa o dilin ana sayfasına
  bağlar. Her sayfa kendi dilini `<html lang>`'de söyler, çevrili sayfalar
  `hreflang` ile eşlenir (site haritasında da), blog listeleri yalnızca
  sayfanın dilindeki yazıları gösterir. Next ve Astro çıktısında aynı.
- **Sayfa başına SEO** — her sayfanın kendi arama başlığı, açıklaması ve
  paylaşım görseli var; boş bırakılan alan sitenin kendisininkini kullanır.
  Paylaşım görseli olmayan sayfaya build sırasında adıyla bir kart çizilir.
  Bir sayfa arama motorlarından gizlenebilir; o zaman site haritasına da
  girmez. `verify:export` her sayfanın başlığını, açıklamasını, kanonik
  adresini, paylaşım görselini ve site haritasını denetler.
- **Blog** — sayfa eklerken "Blog yazısı"nı işaretleyip bir tarih verin:
  sayfa bir yazı başlığı ve yazı metniyle başlar, her "Blog yazıları"
  bloğu onu açıklaması ve kapağıyla, en yenisi üstte listeler. Yazı metni
  biraz Markdown anlar (`##` başlık, liste, `**kalın**`, bağlantı).
  Editörde yazı, tuvalde tasarlanan bir sayfadır; indirilen projede blog
  bir koleksiyondur, her yazı `content/collections/blog/` altında kendi
  dosyasıdır ve hep olduğu adreste derlenir. İndirilen proje statik kalır:
  her yazının paylaşım kartı `article` türünde, `BlogPosting` JSON-LD'si
  var, site haritası yazının tarihini kullanır.
- **Kendi bloğun** — editörde bir React bileşeni yazın (ya da bir `.tsx`
  dosyası açın), öteki bloklar gibi kullanın: alanları sağ panelde çıkar,
  tuvalde çizilir, indirilen projede `blocks/Custom/<Ad>.tsx` olur. Editör
  onu tarayıcıda derler; indirilen projede derlenmeyecek importu ve
  kalıpları kabul etmez. Ayrıntı: [docs/CUSTOM-BLOCKS.md](docs/CUSTOM-BLOCKS.md).
- **Astro çıktısı** — indirme düğmesinin yanından "Astro"yu seçin, aynı
  site bir Astro projesi olarak iner: aynı bloklar ve içerik, her sayfa ve
  blog yazısı statik bir `.html` dosyası, aynı SEO etiketleri, site
  haritası, robots.txt ve JSON-LD. Fontları Astro'nun kendi font API'si
  indirip siteyle birlikte sunar. JavaScript yalnızca kaydırmalı galeride
  (Carousel) var, o da bir ada olarak; galerisiz sayfa hiç JavaScript
  taşımaz. Astro'da çizilmiş paylaşım kartı yok: paylaşım görseli
  verilmeyen sayfa görselsiz paylaşılır.
- **Gidiş-dönüş** — indirdiğiniz zip'i (ya da içindeki `content/site.json`'ı)
  editörde açıp düzenlemeye devam edin (Next ya da Astro). Çok sayfadan önce indirilmiş tek
  sayfalık projeler (`content/page.json`) de açılır. Görseller zip'ten geri gelir; dosya
  şemayla doğrulanır, bilinmeyen blok tipleri adıyla söylenir.
- **Sürüm geçmişi** — Geçmiş paneli sitenin eski hâllerini listeliyor ve
  birine geri dönüyor. Düzenlemeye her dönüşünüzde, çalışırken on dakikada
  bir ve "Sıfırdan başla" ya da sayfa silmeden önce sürüm saklanıyor; bu
  işlemler geri alınabiliyor. Site gibi tarayıcıda duruyor.
- **GitHub'a gönder** — Dışa aktar → GitHub'a gönder, projeyi (Next ya da
  Astro) kendi GitHub hesabınızdaki bir repoya koyar; oluşturduğunuz bir
  tokenla doğrudan tarayıcıdan gider, araya Kiln sunucusu girmez. Repoyu
  Vercel'e ya da Netlify'a bir kez bağlayın; sonraki her gönderim yeni
  sürümü yayına alır.
- **Temiz export** — sadece kullandığınız bloklar, sadece kullandığınız
  npm paketleri, kullandığınız boşluk sınıfları kadar `@source inline`.
- **Editör arayüzü İngilizce ve Türkçe.** Sitenin kendi dili site başına
  seçilir; indirilen README ve yorumların dili ona göre belirlenir.

## Ne yok

Bilerek yok, "yakında" diye değil:

- Kullanıcı hesabı, oturum, sunucu, veritabanı
- Barındırılan bir CMS ya da istek anında sunulan içerik (koleksiyonlar
  projedeki dosyalardır ve blog yazıları da içinde, statik sayfalara
  derlenir)
- Kendi bloklarında istemci JavaScript'i (`"use client"`) ve özel CSS
  dosyaları. İstemci JavaScript'i taşıyan tek hazır blok Carousel
- Tema marketi

## Belgeler

Belgeler İngilizce:

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — studio, şema ve export
  nasıl birbirine bağlanıyor
- [docs/BLOCKS.md](docs/BLOCKS.md) — adım adım yeni blok yazmak
- [docs/DESIGN.md](docs/DESIGN.md) — görsel kararlar: tipografi ölçeği,
  boşluk ritmi, kart ve görsel tercihleri. Bloklar buna göre yazıldı.
- [CONTRIBUTING.md](CONTRIBUTING.md) — kurulum, testler, pull request
- [CHANGELOG.md](CHANGELOG.md) — sürüm notları (Türkçe)

## Lisans

MIT-0 (MIT No Attribution) — `LICENSE`. İndirdiğin kod senin: içinde lisans notu tutman gerekmez. Katkı için `CONTRIBUTING.md` ve `CODE_OF_CONDUCT.md`.

## Notlar

**Fontlar preload edilmiyor.** Tema paneli sekiz font sunduğu için hepsini
preload etmek her sayfaya ~450 KB bağlıyordu ve LCP'yi 5.6 sn'ye çıkarıyordu.
Artık fontlar CSS onlara başvurunca yükleniyor (`display: swap`). İndirilen
sitede bu sorun yok: orada yalnızca seçtiğiniz iki font tanımlanır.

**Build ağ ister.** `next/font/google` fontları derleme sırasında indirir;
ilk build'den sonra `.next/cache` devreye girer. Çevrimdışı ortamda hem
studio hem export build'i düşer.

**Vercel:** ek ayar gerekmez. `npm run build` yeterli — `prebuild` paketleyiciyi
kendi çalıştırır. Build makinesinin `fonts.googleapis.com`'a erişmesi gerekir
(Vercel'de varsayılan olarak erişir).

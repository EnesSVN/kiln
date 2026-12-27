# Değişiklik günlüğü

Sürüm notları fazların dökümü değil; her madde kullanıcının gördüğü bir
değişiklik. Tarihler yayın değil geliştirme tarihleri.

## Yayınlanmadı

- **GitHub'a gönder**: Dışa aktar menüsünden proje (Next ya da Astro)
  kendi GitHub hesabınızdaki bir repoya gönderiliyor. Gönderim doğrudan
  tarayıcıdan, sizin oluşturduğunuz bir tokenla yapılıyor; araya sunucu
  girmiyor. Yeni repo gizli açılıyor, var olan bir repo onay sorulmadan
  değişmiyor, her gönderim tek bir commit. Panel ardından Vercel ve
  Netlify'a yönlendiriyor; repo bir kez bağlanınca sonraki gönderimler
  kendiliğinden yayına çıkıyor. Gönderim panel kapansa da sürüyor ve
  sonucu kalıyor; site değişince panel öteki sitenin reposunu taşımıyor;
  herkese açık bir repoya gönderirken bunun açık kalacağı söyleniyor
- Eski bir editör sürümünün zip'i içe aktarılınca, bu sürümün yazdığından
  farklı dosyalar elle değiştirilmiş gibi değil, eski sürümden kalma olarak
  listeleniyor
- **Blog bir koleksiyon**: editörde yazı yine tuvalde tasarlanan bir sayfa;
  indirilen projede her yazı `content/collections/blog/<adres>.json`
  dosyası (ikinci dildeki yazılar `blog/<dil>/` içinde) ve `content/site.json`
  blogu koleksiyonlar arasında `"kind": "posts"` ile anıyor. Yazılar hep
  oldukları adreste derleniyor, elle eklenen bir yazı dosyası sitede ve
  içe aktarmada yazı olarak çıkıyor, `npm run check` yazı dosyalarını da
  satırıyla denetliyor. Sitede `blog` adlı bir koleksiyon varsa yazılar
  `posts` klasörüne gidiyor
- Site kaydı sürüm 4: eski bir editör yazı dosyalarını koleksiyon girişi
  sanıp yazıları kaybetmek yerine dosyayı açmayı reddediyor. Sürüm 2 ve 3
  kayıtları, 2.0'ın zip'leri (yazılar `site.json` içinde) kayıpsız açılıyor;
  bir sonraki indirme yazıları kendi dosyalarına taşıyor
- Yalnız `content/site.json` içe aktarılınca, yazıların zip'te kaldığı
  söyleniyor
- İndirilen README'nin sayfa listesinde yazılar tek tek yer almıyor; elle
  eklenen bir yazı README'yi değiştirmiyor
- Koleksiyonda bir seçenek silinince gelen soruda İptal denirse girişler
  kalıyor ve seçenek listeye geri ekleniyor; önceden indirilen projede
  `npm run check` bu girişleri reddediyordu
- Kendi bloğunda gerçek bir `fields` tanımı yoksa yorum satırındaki tanım
  artık okunmuyor

## v2.0.0 — 2026-12-27

Koleksiyonlar ve indirilen projenin güvenle geri dönmesi. Bu sürümün
kaydettiği siteler (site sürümü 3) daha eski bir editörde açılmaz; eski
siteler kayıpsız açılır.

- Lisans MIT-0 oldu: indirdiğin kodda lisans notu tutman gerekmiyor
- Site kaydı sürüm 3: koleksiyonları bilmeyen eski bir editör onları
  sessizce silmek yerine dosyayı açmayı reddediyor
- Next projesinde ana sayfa dışındaki sayfaların paylaşım görseli 404
  veriyordu; her sayfanın kartı artık açılıyor
- Alan türü değişince, seçenek düzeltilince, alan silinince, içe aktarmada
  ve Baştan başla'da girişlerin verisi sessizce kaybolmuyor: ya önce
  soruluyor ya da bildirim neyin değiştiğini söylüyor
- İndirilen projede site kurucunun adı geçmiyor: menü, geri sayım ve
  önce-sonra betiklerindeki adlar, başlık kimlikleri, boş görsel sınıfları,
  animasyon adları ve README cümleleri nötrleşti. Her örnek siteyi iki çıktı
  türünde ve iki dilde tarayan bir test bunu koruyor
- İndirilen projede `npm run check`: `content/site.json` ve koleksiyon
  girişleri, projeyle gelen `content/site.schema.json`'a göre denetleniyor;
  çatışma işareti, sözdizimi hatası, yanlış tür, olmayan blok, sayfa adresi
  kuralları, eksik görsel satırıyla söyleniyor
- İndirilen README'de yeni bir indirmeyi git ile almanın tarifi (export
  dalı, ayrı worktree, birleştirme) ve onu bozan adımlar
- Zip'ten içe aktarmada her dosya, sonraki indirmenin yazacağıyla
  karşılaştırılıyor; geri gelmeyecek dosyalar adıyla söyleniyor.
  Tanınmayan blok tipi içe aktarmayı, kurala uymayan kendi blok indirmeyi
  artık durdurmuyor. Daha yeni bir sürümün dosyası onarılmadan, açıkça
  reddediliyor
- **Koleksiyonlar**: projeler, ürünler, kişiler gibi tipli listeler.
  Koleksiyonlar panelinde alanlar tanımlanıp girişler dolduruluyor, yeni
  **Koleksiyon** bloğu bunları kart ya da liste olarak gösteriyor. İndirilen
  projede her giriş `content/collections/<ad>/<slug>.json` dosyası, her
  koleksiyon `/<ad>.json` olarak da yayımlanıyor; zip'ten içe aktarmada
  girişler geri geliyor
- İletişim formunun ek alanlarına sabit bir anahtar verilebiliyor; iki
  alan aynı anahtarı göndermiyor
- Çıktıda LF satır sonlu `.gitattributes`; stüdyo ilk kayıttan sonra
  tarayıcıdan kalıcı depolama istiyor
- `npm run check` artık boş (`null`) bırakılmış listeleri ve alanları,
  açıklaması (alt) olmayan görselleri ve kendi blokların alanlarını da
  yakalıyor; aynı sorunu bir kez söylüyor
- İçe aktarma uyarısı, kullanıcının kendi eklediği dosyaları ve editörün
  yazdığından farklı olan dosyaları ayrı listeliyor; farkın editörün yeni
  bir sürümünden de gelebileceğini söylüyor. Adı adrese uymayan elle
  eklenmiş bir koleksiyon girişi atılmıyor, uygun bir adla geliyor. Çok
  dosyalı bir zip artık tümüyle belleğe okunmuyor
- Seçim alanının seçeneklerine boşluk ve virgül yazılabiliyor
- README'deki güncelleme tarifi PowerShell'de de çalışıyor ve değişmemiş
  bir indirmede durmuyor
- İngilizce arayüzde tek sayılar tekil: "1 entry", "1 link goes nowhere"
- Koleksiyon girişlerine isteğe bağlı kendi sayfaları: Koleksiyonlar
  panelinde açılınca her giriş `/<koleksiyon>/<giriş>` adresinde, sitenin
  menüsü ve alt bilgisiyle statik bir sayfa olur; kartlar bu sayfaya gider,
  sayfalar site haritasına girer. Sitenin kendi adreslerini ya da ikinci
  dilin kodunu alan bir ad için kapalı kalır

## v1.0.0 — 2026-12-27

Koleksiyonlardan önceki hâl; `v1` dalında ve `v1.0.0` etiketinde duruyor.

- `ROADMAP.md` kaldırıldı. Katkı ilkeleri artık `CONTRIBUTING.md`'de;
  README'lerdeki ve tanıtım sayfasındaki yol haritası bağlantıları çıktı
- Bloklar daha serbest: her blokta köşe, yazı boyu, içerik genişliği, hiza
  ve arka plan için hazır seçenekler ve serbest değerli bir Görünüm grubu
  var. Görselli giriş, hakkımızda, özellikler ve ekip bloklarında görselin
  yeri ve oranı seçiliyor. Görselli girişe ikinci buton, referanslara
  fotoğraf ve yıldız puanı, alt bilgiye ek bağlantı sütunları, iletişim
  formuna ek alanlar, fiyat listesine kategori ve küçük görsel eklendi.
  Üç başlık bloğuna logo görseli konuyor
- Yeni **Sütunlar** bloğu: 2–4 sütunun her birine başlık, metin, görsel ve
  buton blokları sürükleniyor. İç bloklar site.json'da sütunun içinde
  saklanıyor, Next.js ve Astro çıktısında aynı biçimde basılıyor
- Kaynak kodda Türkçe ad, dosya adı ve yorum kalmadı; Türkçe bir sitenin
  indirmesinde yorumlar Türkçeye çevriliyor

- İki dilli site: Site bilgileri panelinden ikinci dil seçiliyor; o dilin
  ana sayfası (`/en`) sitenin ana sayfasının kopyası olarak açılıyor ve
  sayfaların çevirisi Sayfalar panelinden tek düğmeyle oluşturuluyor
  (`/en/about`). Yeni **dil seçici** bloğu sayfayı öteki dildeki hâline,
  çevirisi yoksa o dilin ana sayfasına bağlıyor. İndirilen projede
  (Next ve Astro) her sayfa kendi dilini `<html lang>`'de söylüyor, çevrili
  sayfalar `hreflang` ile birbirine ve site haritasında eşleniyor, blog
  listeleri yalnızca sayfanın dilindeki yazıları gösteriyor. Menü, duyuru
  ve alt bilgi her dilde ayrı ortak blok. İkinci dil kaldırılınca o dilin
  sayfaları ve dil seçici gidiyor (önce sürüm geçmişine bir sürüm alınıyor)
- Sürüm geçmişi: "Geçmiş" panelinde sitenin eski hâlleri listeleniyor ve
  biri seçilip siteye geri dönülüyor. Düzenlemeye her dönüşte ve uzun bir
  oturumda on dakikada bir sürüm saklanıyor; son 30 sürüm kalıyor, her
  günden en az biri. Sıfırdan başlamadan, sayfa ya da kendi bloğu
  silinmeden ve bir sürüme dönmeden önce o anki hâl de saklanıyor, yani bu
  işlemler hemen geri alınabiliyor. İstenirse adlı sürüm de alınıyor.
  Geçmiş, site gibi yalnızca o tarayıcıda duruyor
- Görsel kırpma ve odak noktası: yüklenen fotoğraf editörde kırpılıyor
  (serbest, kare, 4:3, 3:2, 16:9, 3:4); çerçeve fareyle ya da ok
  tuşlarıyla taşınıp köşelerinden boyutlandırılıyor ve 400/800/1600
  sürümleri kırpılmış hâlden yeniden üretiliyor. Odak noktası seçilen
  görselde blok fotoğrafı kendi oranına kestiğinde o kısım görünür
  kalıyor (çıktıda `object-position`). Adresle bağlanan, SVG ve hareketli
  GIF görseller kırpılmıyor, odakları seçilebiliyor

- Beş yeni blok. **Önce-sonra**: iki görsel üst üste, aradaki ayraç
  sürüklenerek ya da klavyenin ok tuşlarıyla karşılaştırılıyor.
  **Geri sayım**: bir etkinliğe kalan gün, saat, dakika ve saniye; tarih
  yazıldığı yerin saatiyle, süre dolunca kendi metni çıkıyor.
  **Randevu**: kısa bilgiler ve Calendly gibi bir randevu sayfasına giden
  düğme. **Bülten kaydı**: tek e-posta kutusu, Mailchimp ya da Buttondown
  gibi bir servise gönderiyor. **WhatsApp düğmesi**: ekranın alt köşesinde
  sabit duran sohbet bağlantısı, istenirse hazır mesajla. Hiçbiri istemci
  bileşeni değil; sayaç ve kaydırıcı küçük satır içi script'le çalışıyor
- Editör, sitede görünmeyecek blokları söylüyor: form adresi olmayan
  bülten, ülke kodu olmayan WhatsApp numarası, takvimde olmayan geri sayım
  tarihi

- Kendi bloğun: "Kendi blokların" panelinde bir React bileşeni yazılıyor
  (ya da .tsx dosyası açılıyor) ve öteki bloklar gibi kullanılıyor. Alanları
  sağ panelde düzenleniyor (`image` ve `link` Kiln'in kendi alanları),
  animasyon alanı kendiliğinden geliyor, `resp()` kullanan prop boşluk
  alanı alıyor. Editör kaynağı tarayıcıda derliyor; indirilen projede
  derlenmeyecek importu, `"use client"`'ı, tipsiz prop'u ve sözdizimi
  hatasını satırıyla söyleyip kaydetmiyor. Yeniden adlandırılan blok
  sayfalardaki yerini koruyor, silinen blok sayfalardan da kalkıyor
- İndirilen projede kendi blokları `blocks/Custom/<Ad>.tsx` dosyası; zip
  editörde açılınca bu dosyalardan geri geliyor. İçinde kod olan bir dosya
  açılmadan önce editör blokların adını verip soruyor. `verify:export`
  kendi bloklu bir fikstürle (`tests/fixtures/custom-block.json`) gerçek
  derleme yapıp blokların sayfada çizildiğini denetliyor

- Astro çıktısı: indirme düğmesinin yanındaki seçimle site Next yerine
  Astro projesi olarak inebiliyor. Bloklar, içerik, görseller ve kendi
  blokların aynı; her sayfa ve blog yazısı statik bir `.html`, SEO
  etiketleri, site haritası, robots.txt ve JSON-LD Next çıktısıyla aynı.
  Fontlar Astro'nun font API'siyle siteyle birlikte sunuluyor (Türkçe
  harfler için `latin-ext` dahil). Kaydırmalı galeri tarayıcıda bir ada
  olarak canlanıyor, öteki bloklar JavaScript taşımıyor. Seçim tarayıcıda
  hatırlanıyor; Astro zip'i de editörde geri açılıyor
- `verify:export --astro` Astro çıktısını gerçekten derleyip her sayfanın
  HTML'ini, adaları ve yazı tiplerini denetliyor; CI iki siteyle koşuyor

- Sayfa başına SEO: Sayfalar panelinde her sayfanın arama başlığı,
  açıklaması ve paylaşım görseli ayrı ayrı yazılabiliyor; boş kalan alan
  sitenin kendisininkini kullanıyor. Ana sayfanın açıklaması artık yok
  sayılmıyor
- Paylaşım görseli olmayan her sayfaya build sırasında adıyla bir kart
  çiziliyor (eskiden yalnızca ana sayfanın kartı vardı, öteki sayfalar
  görselsiz paylaşılıyordu)
- "Arama motorlarından gizle": sayfa `noindex` alıyor ve site haritasına
  girmiyor. Mimarlık demosundaki yeni KVKK sayfası böyle
- `verify:export` her sayfanın başlığını, açıklamasını, kanonik adresini ve
  paylaşım görselini, site haritasını ve robots.txt'yi denetliyor
- Blog: sayfa eklerken "Blog yazısı" işaretlenip tarih verilebiliyor. Yazı
  sayfası bir yazı başlığı (tarih, başlık, özet, kapak, geri bağlantısı)
  ve yazı metniyle başlıyor; yazı metni `##` başlık, liste, alıntı,
  `**kalın**`, `*eğik*` ve bağlantı anlıyor
- Yeni "Blog yazıları" bloğu sitedeki yazıları en yenisi üstte, kart ya da
  liste olarak gösteriyor; kaç yazı gösterileceği seçilebiliyor
- İndirilen projede yazının paylaşım kartı `article` türünde ve yayın
  tarihini taşıyor, sayfada `BlogPosting` JSON-LD var, site haritası
  yazının tarihini kullanıyor. Kendi paylaşım görseli olmayan yazı, SVG
  değilse kapağını paylaşım görseli yapıyor
- Mimarlık demosunda üç yazılık bir blog ve metni yazılmış KVKK sayfası
  var; `verify:export` listelerin ve yazı sayfalarının çıktısını denetliyor

- Çok sayfa: site artık birden fazla sayfa tutuyor. "Sayfalar" panelinden
  sayfa ekleniyor, seçiliyor, adı, adresi ve açıklaması değiştiriliyor,
  sıralanıyor ve siliniyor. Üst menü, duyuru şeridi ve alt bilgi her sayfada
  aynı; birinde değişince hepsi değişiyor. Yeni sayfa istenirse menüye
  ekleniyor; adresi değişen sayfaya giden bağlantılar da değişiyor, silinen
  sayfanınkiler listelerden çıkıyor. Bağlantı alanı öteki sayfaları ve
  bölümlerini öneriyor, olmayan sayfayı ya da bölümü söylüyor
- İndirilen projede her sayfa kendi adresinde (`app/[slug]/page.tsx`),
  kendi başlığı ve açıklamasıyla; site haritası hepsini listeliyor. İçerik
  `content/site.json`'da (eskiden `content/page.json`)
- Eski tek sayfalık kayıtlar, JSON dosyaları ve zip'ler açılmaya devam
  ediyor: ana sayfa oluyorlar
- Mimarlık demosu dört sayfa: ana sayfa, stüdyo, süreç ve iletişim
- `verify:export` her sayfanın HTML'ini ve sayfalar arası bağlantıları
  denetliyor

- Blok ekleyip hemen ardından sayfa eklenince (ya da sayfanın adı, adresi,
  sırası değişince) yarım saniye sonra eski kayıt yenisinin üstüne
  yazılıyor ve yeni sayfa kayboluyordu; düzeltildi
- `npm run test:editor`: editörün kendisini açan testler. Her bloğu ekleme
  ve düzenleme, sayfalar, blog, SEO alanları, görsel yükleme, kayıt ve
  yeniden açma, dil, tema, site bilgileri, siteler ve zip'in inip geri
  yüklenmesi. CI'da da koşuyor

- İletişim formu artık bir gönderim adresine (form servisi ya da kendi
  sunucunuz) POST edebiliyor; adres boşsa eskisi gibi e-posta uygulamasını açar
- `npm test` Node 22'de de çalışıyor
- `npm run typecheck` temiz kurulumda `generated/` klasörünü kendisi üretiyor
- GitHub Actions: kurulum, typecheck, test, i18n denetimi, build ve
  `verify:export`
- README görsel yükleme konusunda kendisiyle çelişmiyor
- İndirilen sitede işletme adı `</script>` içerse bile JSON-LD sayfayı bozmuyor
- Puck 0.24.3, Next 16.5.2: `npm audit` temiz
- Node 22 ve üstü gerekiyor (`engines`, `.nvmrc`); CI Node 22 ve 24'te koşuyor
- İndirilen projenin README'si ve kod yorumları sitenin dilini izliyor:
  Türkçe sitede Türkçe, diğer dillerde İngilizce. Kod iki durumda da aynı
- İndirilen README'nin yapı bölümü `site-url.ts`'i doğru anlatıyor
- README İngilizce (Türkçesi `README.tr.md`); `ROADMAP.md`,
  `docs/ARCHITECTURE.md`, `docs/BLOCKS.md` (blok yazma rehberi),
  `CODE_OF_CONDUCT.md`, issue ve pull request şablonları eklendi.
  `CONTRIBUTING.md` ve `docs/DESIGN.md` İngilizce
- İndirilen projeyi editöre geri alma: "JSON ya da zip aç" projenin zip'ini
  ya da `content/page.json`'ı da açıyor. Zip'teki `public/images/` görselleri
  geri gömülüyor, yalnızca page.json açılınca eksik görsellerin sayısı
  söyleniyor. Dosya şemayla doğrulanıyor, editörde olmayan blok tipleri
  adıyla bildiriliyor; aynı kimlikte kayıtlı site varsa üstüne yazılmıyor,
  kopya olarak açılıyor
- Yüklenen görseller IndexedDB'de: birkaç fotoğraf artık tarayıcı kotasını
  doldurmuyor. Eski kayıtlardaki görseller açılışta kendiliğinden taşınıyor;
  IndexedDB yoksa görseller eskisi gibi kayıtta kalıyor. Bulunamayan görsel
  editörde söyleniyor ve proje indirmesini durduruyor
- Editör sayfası kancalara bölündü (`app/edit/hooks/`)
- İndirilen projeye giden `lib/` dosyaları elle tutulan listelerden değil
  import'lardan çıkıyor; boşluk ölçeği tek dosyada (`lib/scale.mjs`, çıktıya
  da gidiyor). Çıktının dosya listesi için anlık görüntü testi eklendi
- `package.json`'daki yanlış `packageManager` (pnpm) alanı kaldırıldı; proje
  npm ve `package-lock.json` kullanıyor
- Dört yeni blok: fiyatlar (paket kartları, rozetle öne çıkan paket),
  ekip (kare portre, görev, kısa tanıtım), logo şeridi ve istatistikler
  (büyük rakam, altında etiket). Atölye, Mimarlık ve Kepenk demolarında
  örnekleri var. Çekmece küçük resimleri henüz üretilmedi
- Yedi yeni blok daha: hakkımızda, adımlar (yan yana ya da zaman
  çizelgesi), saatler ve konum, menü ve fiyat listesi, video (YouTube ya
  da Vimeo; oynat'a basılana kadar hiçbir şey yüklenmiyor, JavaScript yok),
  karşılaştırma tablosu ve duyuru şeridi. Bahçe, Kepenk, Atölye ve
  Mimarlık demolarında örnekleri var
- `verify:export` bölüm kimliğini sayfada görünen metin sanmıyor

## v1.0 — 2026-08

İlk sürüm. Sürükle-bırak ile site kurulur, çıktısı Kiln'e ait tek satır
içermeyen bir Next.js repo'sudur.

### Editör
- 15 blok: 3 başlık, 3 hero, hizmetler, özellikler, galeri, carousel,
  referanslar, SSS, CTA, iletişim, alt bilgi
- Tuvalde doğrudan yazma (metin ve açıklama alanları)
- Tema paneli: 6 renk, 2 font, 4 tipografi boyutu, köşe yuvarlaklığı,
  boşluk yoğunluğu. Dört hazır tema
- Animasyon paneli: tür, süre, gecikme, tetikleyici, kelime/harf bölme
- Görsel yükleme: sürükle-bırak, tarayıcıda 400/800/1600 üretimi ve
  WebP dönüşümü
- Site seçici: aynı tarayıcıda birden çok site, yeniden adlandırma, silme
- Blok kilitleme
- Kaydetme göstergesi ve ⌘S; sekme kapanırken bekleyen kayıt yazılır
- İkinci sekme uyarısı
- Arayüz İngilizce ve Türkçe

### Çıktı
- Yalnızca kullanılan bloklar ve yalnızca kullanılan npm paketleri
- `content/page.json` — tüm içerik tek dosyada
- `app/tokens.css` — renk ve tipografi değişkenleri
- JSON-LD LocalBusiness, sitemap, robots, manifest, site ikonu
- Sosyal medya kartı build sırasında üretilir (`next/og`)
- Yayın adresi tek yerde: `NEXT_PUBLIC_SITE_URL`
- Yüklenen görseller `public/images/` altına gerçek dosya olarak yazılır;
  çıktıda base64 yoktur

### Kalite
- `npm run verify:export` — zip'i açar, `npm install` ve `npm run build`
  çalıştırır, uyarı çıkarsa başarısız olur
- `npm test` — birim testler (node:test, ek bağımlılık yok)
- `npm run i18n:check` — çevirisi eksik etiket kalmadığını doğrular
- `npm run thumbs` — çekmecedeki blok küçük resimlerini üretir

### Bilinen sınırlar
- Tek sayfa siteler (çoklu sayfa yok)
- Depolama tarayıcıda: `localStorage`. Sunucu, hesap ve veritabanı yok
- Apple dokunma ikonu SVG; eski Safari sürümleri yok sayar

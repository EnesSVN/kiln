import type { Data } from "@puckeditor/core";
import { type MutableRefObject, useCallback, useEffect, useRef, useState } from "react";
import { setDemoYukleyici } from "@/lib/demo-store";
import { type Lang, ui } from "@/lib/i18n";
import { GeriYuklemeHatasi } from "@/lib/import-core";
import { dosyadanSite } from "@/lib/import-site";
import { getLang } from "@/lib/lang-store";
import { lockedIds, setLocked, useLockedIds } from "@/lib/lock-store";
import {
  ANA_SAYFA,
  type SayfaDegisikligi,
  type YeniSayfa,
  ceviriOlustur,
  dilAnaSayfasi,
  ikinciDiliAc,
  ikinciDiliKapat,
  ikinciDildeMi,
  ikinciDil,
  sayfaEkle,
  sayfaGuncelle,
  sayfaSil,
  sayfaTasi,
  tumDugumler,
} from "@/lib/pages";
import { setSayfalar } from "@/lib/pages-store";
import { ozelBlokuSil, ozelBlokuYaz } from "@/lib/ozel-blok-core.mjs";
import { BASLIK_SINIRI, metniKes, parseSite } from "@/lib/schema";
import { type Onarim, siteyiOnar } from "@/lib/site-onar";
import {
  type BozukKayit,
  bozukKayit,
  gorselBakimi,
  gorselleriYukle,
  deleteSite,
  listSites,
  loadSite,
  openSite,
  type SurumOzeti,
  surumAl,
  surumSil,
  surumSitesi,
  surumleriListele,
} from "@/lib/storage";
import { setThemeTokens } from "@/lib/theme-store";
import type { Meta, Page, Site, Tokens } from "@/lib/types";
import { puckDataToSite } from "@/puck/adapter";
import { languageSwitchConfig } from "@/puck/language-switch.config";
import { surumZamani } from "../GecmisPanel";
import { DEMOLAR, type SetNotice, bosSite, hataMetni } from "../edit-utils";
import { yeniKimlik } from "@/lib/kimlik";

/** Tuval değişikliğinden sonra gözlemcilerin güncel siteyi görme gecikmesi. */
export const GUNCEL_GECIKME_MS = 300;

type Kayit = {
  siteRef: MutableRefObject<Site | null>;
  kaydet: (s: Site) => boolean;
  /** Bekleyen kaydı yazar; yazılamadıysa false. */
  flush: () => boolean;
  /** Bekleyen kaydı yazmadan bırakır. */
  iptal: () => void;
  scheduleSave: (s: Site) => void;
  setKayitDurumu: (d: "temiz") => void;
};

/**
 * Sitenin kendisiyle ilgili her şey: açılışta yükleme, Puck'tan gelen
 * değişiklik, tema ve site bilgisi, site açma/yeni/yeniden adlandırma,
 * sıfırlama, demo ve dosyadan yükleme, sayfa ekleme/silme/seçme.
 *
 * Puck bir seferde TEK sayfayı düzenliyor (aktifSlug). Sayfa değişince
 * tuval o sayfanın bloklarıyla yeniden kuruluyor (reloadKey).
 */
export function useSiteActions({
  lang,
  setNotice,
  kayit,
  indir,
}: {
  lang: Lang;
  setNotice: SetNotice;
  kayit: Kayit;
  indir: (blob: Blob, name: string) => void;
}) {
  const { siteRef, kaydet, flush, iptal, scheduleSave, setKayitDurumu } = kayit;
  const [site, setSiteDurumu] = useState<Site | null>(null);
  /**
   * Tuvaldeki düzenlemeler dahil GÜNCEL site, gözlemciler için (ölü bağlantı
   * uyarısı, kendi blok kullanım sayısı).
   *
   * `site` Puck'ı kuran veri: tuvaldeki her değişiklikte güncellenmiyor,
   * yoksa Puck kendi durumuyla yarışırdı. Gözlemciler ona baktığı için
   * bayat kalıyordu: az önce eklenen kendi bloğu "hiçbir sayfada yok"
   * görünüyor, ölü bağlantı uyarısı düzeltilmiş bağlantıyı hâlâ sayıyordu.
   * Bu kopya tuval değişikliklerinden kısa bir gecikmeyle güncelleniyor.
   */
  const [guncelSite, setGuncelSite] = useState<Site | null>(null);
  const guncelZamanlayici = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setSite = useCallback((s: Site) => {
    if (guncelZamanlayici.current) clearTimeout(guncelZamanlayici.current);
    guncelZamanlayici.current = null;
    setSiteDurumu(s);
    setGuncelSite(s);
  }, []);
  useEffect(() => () => {
    if (guncelZamanlayici.current) clearTimeout(guncelZamanlayici.current);
  }, []);
  // İçe aktarmada Puck'ı yeni veriyle yeniden kurmak için.
  const [reloadKey, setReloadKey] = useState(0);
  const [aktifSlug, setAktifSlug] = useState(ANA_SAYFA);
  const kilitliler = useLockedIds();

  /** Boş bir sitenin tek sayfası: boş ana sayfa. */
  const bosSayfalar = useCallback(
    (): Page[] => [{ slug: ANA_SAYFA, title: ui(lang, "pageHome"), nodes: [] }],
    [lang],
  );

  /**
   * Site değişti, tuval yeniden kurulsun. Sayfa işlemlerinin ortak sonu:
   * ref, durum, açık sayfa, bağlantı alanının sayfa listesi ve hemen kayıt
   * (sayfa eklemek ya da silmek beklemeye bırakılacak bir değişiklik değil).
   */
  const uygula = useCallback(
    (s: Site, slug: string) => {
      siteRef.current = s;
      setSite(s);
      setAktifSlug(slug);
      setSayfalar(s, slug);
      setReloadKey((k) => k + 1);
      kaydet(s);
    },
    [kaydet, siteRef],
  );

  /**
   * Blok verisi onarıldı (lib/blok-onar.ts): kayda geçir ki önizleme ve
   * indirilen proje de onarılmış veriyi görsün. Tuval yeniden kurulmuyor;
   * zaten onarılmış veriyle çiziliyor.
   */
  const onarimiKaydet = useCallback(
    (s: Site) => {
      siteRef.current = s;
      setSite(s);
      kaydet(s);
    },
    [kaydet, siteRef],
  );

  /** Siteyi editöre koyar: ref, tema, kilitler, tuval. */
  const yerlestir = useCallback(
    (s: Site) => {
      siteRef.current = s;
      // Panellerin AYRI meta/tokens kopyası YOK. Vardı ve şu hatayı üretiyordu:
      // "Sıfırdan başla" site nesnesini temizliyor ama panelin kopyasına
      // dokunmuyordu; kullanıcı başlığı değiştirince panel eski müşterinin
      // işletme adını, telefonunu, adresini ve koordinatını geri yazıyordu.
      setThemeTokens(s.tokens);
      setLocked(s.locked);
      setSite(s);
      // Başka bir site her zaman ana sayfasından açılır.
      setAktifSlug(ANA_SAYFA);
      setSayfalar(s, ANA_SAYFA);
      setReloadKey((k) => k + 1);
    },
    [siteRef],
  );

  /** Kayıttaki görsel bulunamadıysa söyle (site verisi temizlenmiş olabilir). */
  const eksikGorselUyarisi = useCallback(
    (eksik: number) => {
      if (!eksik) return;
      setNotice({
        kind: "error",
        title: ui(lang, "imagesMissingTitle", { count: eksik }),
        detail: ui(lang, "imagesMissingBody"),
      });
    },
    [lang, setNotice],
  );

  /**
   * Başka siteye geçmeden önce bekleyen kayıt diske yazılır. Yazılamazsa
   * (kota dolu) geçiş sessizce son değişiklikleri atmasın: kullanıcıya
   * sorulur, "hayır" derse açık site olduğu gibi kalır.
   */
  const gecmedenKaydet = useCallback(
    () => flush() || window.confirm(ui(lang, "unsavedLeaveConfirm")),
    [flush, lang],
  );

  /** Onarım listesi, şeritte gösterilecek kadar kısa. */
  const onarimOzeti = useCallback(
    (onarimlar: Onarim[]) => {
      const anahtar = {
        varsayilan: "repairDefault",
        adres: "repairSlug",
        silindi: "repairDeleted",
        kaldirildi: "repairRemoved",
      } as const;
      const satirlar = onarimlar.map((o) => ui(lang, anahtar[o.islem], { path: o.yol }));
      return satirlar.length > 6 ? [...satirlar.slice(0, 6), "…"].join(" · ") : satirlar.join(" · ");
    },
    [lang],
  );

  /**
   * Okunamayan kayıt şeridi: açılışta da, menüden açılan bozuk sitede de
   * aynı. Bozuk site "Onar ve aç" ile onarılıp aynı kimlikle kaydediliyor;
   * okunamayan depo yalnızca olduğu gibi indirilebiliyor.
   */
  const bozukSeridiGoster = useCallback(
    (bozuk: BozukKayit) => {
      const indirAction = {
        label: ui(lang, "brokenRecordDownload"),
        onClick: () =>
          indir(
            new Blob(
              [typeof bozuk.ham === "string" && bozuk.tur === "depo" ? bozuk.ham : JSON.stringify(bozuk.ham, null, 2)],
              { type: "application/json" },
            ),
            "kiln-kurtarma.json",
          ),
      };
      if (bozuk.tur === "depo") {
        setNotice({
          kind: "error",
          title: ui(lang, "brokenRecordTitle"),
          detail: ui(lang, "brokenStoreBody"),
          action: indirAction,
        });
        return;
      }
      const onar = async () => {
        const onarilan = siteyiOnar(bozuk.ham);
        if (!onarilan) {
          setNotice({ kind: "error", title: ui(lang, "repairFailed"), action: indirAction });
          return;
        }
        if (!gecmedenKaydet()) return;
        const duzgun: Site = { ...onarilan.site, id: bozuk.id ?? onarilan.site.id };
        const { site: cozulen, eksik } = await gorselleriYukle(duzgun);
        yerlestir(cozulen);
        kaydet(cozulen);
        setNotice({
          kind: "info",
          title: ui(lang, "repairedTitle"),
          detail: onarimOzeti(onarilan.onarimlar),
        });
        eksikGorselUyarisi(eksik);
      };
      setNotice({
        kind: "error",
        title: ui(lang, "brokenRecordTitle"),
        detail: bozuk.sorunlar.join(" · "),
        action: { label: ui(lang, "brokenRecordRepair"), onClick: () => void onar() },
        actions: [indirAction],
      });
    },
    [eksikGorselUyarisi, gecmedenKaydet, indir, kaydet, lang, onarimOzeti, setNotice, yerlestir],
  );

  useEffect(() => {
    // localStorage sadece istemcide var; ilk render'dan sonra okunmalı.
    let iptal = false;
    const kayitli = loadSite();
    /*
      Şemadan geçmeyen kayıt SESSİZ DÜŞMEZ.

      Düşüyordu: 60 karakteri aşan bir başlık siteyi okunamaz yapıyor,
      editör demoyu açıyor, kullanıcı sayfasını kaybettiğini sanıyordu —
      oysa bayt hâlâ depodaydı. Şerit hem neyin bozuk olduğunu söylüyor
      hem de ham kaydı JSON olarak indirtiyor; kurtarmanın tek yolu bu.
    */
    const bozuk = bozukKayit();
    if (bozuk) bozukSeridiGoster(bozuk);

    void (async () => {
      // Kayıtta görseller IndexedDB başvurusu olarak duruyor; tuvale
      // konmadan önce geri getiriliyor (lib/image-store.ts).
      const { site: initial, eksik } = kayitli
        ? await gorselleriYukle(kayitli)
        : { site: bosSite(getLang()), eksik: 0 };
      if (iptal) return;
      siteRef.current = initial;
      setThemeTokens(initial.tokens);
      setLocked(initial.locked);
      setSite(initial);
      setSayfalar(initial, ANA_SAYFA);
      eksikGorselUyarisi(eksik);
      // Eski kayıtlardaki gömülü görselleri depoya taşı, kullanılmayanları sil.
      void gorselBakimi();
    })();

    return () => {
      iptal = true;
    };
    // Yalnızca açılışta: dil değişince site yeniden yüklenmemeli.
  }, []);

  /**
   * Puck'tan gelen değişiklik. Sayfa, Puck'ı kuran render'dan geliyor
   * (page.tsx): sayfa değiştirilirken eski tuvalden geç gelen bir değişiklik
   * yeni sayfanın üstüne yazılmasın.
   */
  const handleChange = useCallback(
    (data: Data, slug: string) => {
      const base = siteRef.current;
      if (!base) return;
      const next = puckDataToSite(data, base, slug);
      // Kilit listesi editör durumu; site nesnesine burada yazılıyor ki
      // tarayıcı deposuna gitsin. Export sırasında yeniden siliniyor.
      const kilit = lockedIds();
      next.locked = kilit.length ? kilit : undefined;
      scheduleSave(next);
      // Bu sayfada yeni bir bölüm kimliği verildiyse bağlantı alanları görsün.
      setSayfalar(next, slug);
      if (guncelZamanlayici.current) clearTimeout(guncelZamanlayici.current);
      guncelZamanlayici.current = setTimeout(() => {
        guncelZamanlayici.current = null;
        setGuncelSite(siteRef.current);
      }, GUNCEL_GECIKME_MS);
    },
    [scheduleSave, siteRef],
  );

  /** Tema değişimi: tuval anında, kayıt gecikmeli. İçeriğe DOKUNULMAZ. */
  const handleTokens = useCallback(
    (next: Tokens) => {
      const base = siteRef.current;
      if (!base) return;
      setThemeTokens(next);
      const guncel = { ...base, tokens: next };
      setSite(guncel);
      scheduleSave(guncel);
    },
    [scheduleSave, siteRef],
  );

  const handleMeta = useCallback(
    (next: Meta) => {
      const base = siteRef.current;
      if (!base) return;
      const guncel = { ...base, meta: next };
      setSite(guncel);
      scheduleSave(guncel);
    },
    [scheduleSave, siteRef],
  );

  // Kilit değişimi Puck'ın onChange'ini tetiklemiyor; ayrıca kaydediyoruz.
  useEffect(() => {
    const s = siteRef.current;
    if (!s) return;
    const yeni = kilitliler.length ? kilitliler : undefined;
    if (JSON.stringify(s.locked ?? null) === JSON.stringify(yeni ?? null)) return;
    scheduleSave({ ...s, locked: yeni });
  }, [kilitliler, scheduleSave, siteRef]);

  /** Sıfırdan başla — onay ister (E2). */
  const sifirla = useCallback(() => {
    const base = siteRef.current;
    if (!base) return;
    // Sıfırlanan site arayüzün dilini alıyor (yeni müşteri, yeni site gibi).
    // Dil değişecekse onay metni bunu da söylüyor: bilerek İngilizce kurulan
    // site Türkçe arayüzde sessizce Türkçeye dönmesin.
    const dilDegisir = base.meta.lang !== lang;
    const onayMetni = dilDegisir
      ? `${ui(lang, "startOverConfirm")}\n\n${ui(lang, "startOverLang")}`
      : ui(lang, "startOverConfirm");
    if (!window.confirm(onayMetni)) return;
    // Silinen her şey geçmişte kalsın: son otomatik sürüm on dakikadan yeni olabilir.
    if (flush()) surumAl(base.id, "sifirlama");

    /**
     * Sayfa bilgileri de temizleniyor.
     *
     * Önce yalnızca bloklar siliniyordu: yeni müşteri için açılan sayfa
     * eski müşterinin başlığını, telefonunu, adresini ve JSON-LD
     * koordinatını taşımaya devam ediyordu. Tema bilerek KALIYOR —
     * kullanıcı renk/font seçimini yeniden yapmak istemiyor.
     */
    const bos: Site = {
      ...base,
      meta: {
        ...base.meta,
        title: ui(lang, "siteNewTitle"),
        description: "",
        lang,
        ogImage: undefined,
        business: undefined,
      },
      pages: bosSayfalar(),
      locked: undefined,
      // Kendi blokları da gidiyor: onay metni "her sayfa ve blok silinir"
      // diyordu ama kod blokları kalıyordu.
      custom: undefined,
    };
    setLocked(undefined);
    uygula(bos, ANA_SAYFA);
    setNotice({
      kind: "info",
      title: ui(lang, "clearedTitle"),
      detail: ui(lang, "clearedBody"),
    });
  }, [bosSayfalar, flush, lang, setNotice, siteRef, uygula]);

  /** Kayıtlı bir siteyi aç. Bekleyen kayıt önce diske yazılır. */
  const siteAc = useCallback(
    async (id: string) => {
      if (!gecmedenKaydet()) return;
      const acilan = openSite(id);
      if (!acilan) {
        // Bozuk site menüden açılınca da açılıştaki şerit: neyin bozuk
        // olduğu, onarma ve indirme. Bozuk değilse site artık yok (başka
        // sekmede silinmiş); "JSON şemaya uymuyor" deniyordu.
        const bozuk = bozukKayit();
        if (bozuk) bozukSeridiGoster(bozuk);
        else setNotice({ kind: "error", title: ui(lang, "siteGone"), detail: ui(lang, "siteGoneBody") });
        return;
      }
      const { site: cozulen, eksik } = await gorselleriYukle(acilan);
      yerlestir(cozulen);
      setKayitDurumu("temiz");
      eksikGorselUyarisi(eksik);
    },
    [bozukSeridiGoster, eksikGorselUyarisi, gecmedenKaydet, lang, setKayitDurumu, setNotice, yerlestir],
  );

  /** Boş bir site — mevcut temayı devralır, kendi kimliğini alır. */
  const yeniSite = useCallback(() => {
    if (!gecmedenKaydet()) return;
    const temel = siteRef.current;
    if (!temel) return;
    const yeni: Site = {
      ...temel,
      id: yeniKimlik(),
      /*
        Dil ARAYÜZ dilinden geliyor, devralınmıyor.

        Devralınıyordu: İngilizce arayüzde açılan her yeni site, tohum
        demo Türkçe olduğu için lang="tr" doğuyordu — çıktıda Türkçe
        <html lang>, Türkçe aria etiketleri, Türkçe yer tutucu.
      */
      meta: {
        ...temel.meta,
        title: ui(lang, "siteNewTitle"),
        description: "",
        lang,
        ogImage: undefined,
        business: undefined,
      },
      pages: bosSayfalar(),
      locked: undefined,
      // Tema devralınıyor, önceki müşterinin kod blokları devralınmıyor.
      custom: undefined,
    };
    // Kilit listesi ayrı bir depoda: temizlenmezse eski sitenin kimlikleri
    // ilk değişiklikle yeni sitenin kaydına yazılıyordu.
    setLocked(undefined);
    uygula(yeni, ANA_SAYFA);
  }, [bosSayfalar, gecmedenKaydet, lang, siteRef, uygula]);

  /**
   * Siteyi sil. Açık siteyse bekleyen kaydı ATILIYOR (yazılsa silinen site
   * geri dirilirdi) ve kalan ilk siteye ya da yeni boş siteye geçiliyor.
   * Silinemezse site yerinde kalıyor ve kullanıcıya söyleniyor; eskiden
   * silinmiş sayılıp başka siteye geçiliyordu.
   */
  const siteSil = useCallback(
    (id: string): boolean => {
      const acik = siteRef.current?.id === id;
      if (acik) iptal();
      const sonuc = deleteSite(id);
      if (!sonuc.ok) {
        setNotice({ kind: "error", title: ui(lang, sonuc.hata.anahtar) });
        return false;
      }
      if (acik) {
        const kalan = listSites();
        if (kalan.length) void siteAc(kalan[0].id);
        else yeniSite();
      }
      return true;
    },
    [iptal, lang, setNotice, siteAc, siteRef, yeniSite],
  );

  const yenidenAdlandir = useCallback(
    (ham: string) => {
      const temel = siteRef.current;
      // Ad tarayıcının prompt'undan geliyor, orada uzunluk sınırı yok.
      // Şemanın sınırını aşan ad bir sonraki açılışta siteyi düşürüyordu.
      const baslik = metniKes(ham.trim(), BASLIK_SINIRI);
      if (!temel || !baslik) return;
      const yeni: Site = { ...temel, meta: { ...temel.meta, title: baslik } };
      siteRef.current = yeni;
      setSite(yeni);
      kaydet(yeni);
    },
    [kaydet, siteRef],
  );

  /** Boş tuvaldeki "demo yükle" düğmeleri buraya bağlanıyor. */
  const demoYukle = useCallback(
    (id: string) => {
      const ham = DEMOLAR[id];
      if (!ham || !gecmedenKaydet()) return;
      const parsed = parseSite(ham);
      // Yeni kimlik: demo kullanıcının kendi kaydı olur, üstüne yazabilir.
      const yeni: Site = { ...parsed, id: yeniKimlik() };
      yerlestir(yeni);
      kaydet(yeni);
    },
    [gecmedenKaydet, kaydet, yerlestir],
  );

  useEffect(() => {
    setDemoYukleyici(
      demoYukle,
      Object.entries(DEMOLAR).map(([id, veri]) => {
        const baslik = (veri as { meta?: { title?: unknown } }).meta?.title;
        // "Demir Kepenk Sistemleri | İstanbul" -> "Demir Kepenk Sistemleri"
        return { id, ad: typeof baslik === "string" && baslik.trim() ? baslik.split("|")[0].trim() : id };
      }),
    );
    return () => setDemoYukleyici(null, []);
  }, [demoYukle]);

  /**
   * JSON ya da zip aç: studio'nun "JSON indir" dosyası, indirilen projenin
   * content/site.json'ı (eski projelerde content/page.json) ya da projenin
   * zip'inin tamamı (lib/import-site.ts). Zip'te görseller de geri geliyor;
   * yalnızca JSON açılınca eksik kalan görsellerin sayısı söyleniyor.
   */
  const upload = useCallback(
    async (file: File) => {
      if (!gecmedenKaydet()) return;
      try {
        const sonuc = await dosyadanSite(file);
        /*
          Kurtarma JSON'u (ya da bu tarayıcıdan indirilmiş JSON) görselleri
          "kiln-img:" başvurusu olarak taşıyabiliyor. Çözülmeden tuvale
          konuyordu: görseller sayfa yenilenene kadar kırık görünüyordu.
        */
        const { site: parsed, eksik: eksikBasvuru } = await gorselleriYukle(sonuc.site);
        // Kendi blokları kod: dosya başkasından geldiyse açılınca o kod bu
        // tarayıcıda çalışacak. Kullanıcı bilerek açsın.
        const ozelAdlar = (parsed.custom ?? []).map((b) => b.name);
        if (ozelAdlar.length && !window.confirm(ui(lang, "customImportConfirm", { names: ozelAdlar.join(", ") }))) {
          return;
        }
        yerlestir(parsed);
        kaydet(parsed);
        const ayrinti = [
          parsed.pages.length > 1 ? ui(lang, "loadedPages", { count: parsed.pages.length }) : null,
          // Ortak bloklar (menü, alt bilgi) her sayfada bir kez sayılmasın.
          ui(lang, "loadedBody", { count: new Set(tumDugumler(parsed).map((n) => n.id)).size }),
          sonuc.gomulen ? ui(lang, "importImages", { count: sonuc.gomulen }) : null,
          sonuc.kopya ? ui(lang, "importCopy") : null,
          sonuc.onarimlar.length
            ? ui(lang, "importRepaired", {
                count: sonuc.onarimlar.length,
                list: onarimOzeti(sonuc.onarimlar),
              })
            : null,
        ]
          .filter(Boolean)
          .join(" · ");
        setNotice(
          sonuc.eksik.length
            ? {
                kind: "error",
                title: ui(lang, "importMissingTitle", { count: sonuc.eksik.length }),
                detail: `${ui(lang, "importMissingBody")} ${ayrinti}`,
              }
            : eksikBasvuru
              ? {
                  kind: "error",
                  title: ui(lang, "imagesMissingTitle", { count: eksikBasvuru }),
                  detail: `${ui(lang, "imagesMissingBody")} ${ayrinti}`,
                }
              : {
                  kind: "info",
                  title: ui(lang, "loadedTitle", { title: parsed.meta.title }),
                  detail: ayrinti,
                },
        );
      } catch (err) {
        setNotice({
          kind: "error",
          title: ui(lang, "importErrorTitle"),
          detail:
            err instanceof GeriYuklemeHatasi
              ? [
                  ui(
                    lang,
                    err.anahtar,
                    err.anahtar === "importUnknownBlocks" ? { types: err.ayrinti ?? "" } : undefined,
                  ),
                  err.anahtar === "importSchema" || err.anahtar === "importBadJson" ? err.ayrinti : null,
                ]
                  .filter(Boolean)
                  .join(" — ")
              : hataMetni(err),
        });
      }
    },
    [gecmedenKaydet, kaydet, lang, onarimOzeti, setNotice, yerlestir],
  );

  /** Başka bir sayfayı düzenle. Bekleyen değişiklik siteRef'te; kaybolmuyor. */
  const sayfaSec = useCallback(
    (slug: string) => {
      const s = siteRef.current;
      if (!s || slug === aktifSlug || !s.pages.some((p) => p.slug === slug)) return;
      siteRef.current = s;
      setSite(s);
      setAktifSlug(slug);
      setSayfalar(s, slug);
      setReloadKey((k) => k + 1);
    },
    [aktifSlug, siteRef],
  );

  /** Yeni sayfa ekler ve açar. Adres sorunluysa hata fırlatır; panel önceden denetliyor. */
  const sayfaEkleEylem = useCallback(
    (yeni: YeniSayfa) => {
      const s = siteRef.current;
      if (!s) return;
      uygula(sayfaEkle(s, yeni), yeni.slug);
    },
    [siteRef, uygula],
  );

  /** Ad, adres, açıklama ya da arama ayarları. Adres değişince ona giden bağlantılar da değişir. */
  const sayfaGuncelleEylem = useCallback(
    (slug: string, degisiklik: SayfaDegisikligi) => {
      const s = siteRef.current;
      if (!s) return;
      const sonraki = sayfaGuncelle(s, slug, degisiklik);
      const yeniAktif = aktifSlug === slug && degisiklik.slug !== undefined ? degisiklik.slug : aktifSlug;
      uygula(sonraki, yeniAktif);
    },
    [aktifSlug, siteRef, uygula],
  );

  /** Sayfayı siler; açık sayfa silindiyse ana sayfaya dönülür. Onayı panel soruyor. */
  const sayfaSilEylem = useCallback(
    (slug: string) => {
      const s = siteRef.current;
      if (!s || slug === ANA_SAYFA) return;
      if (flush()) surumAl(s.id, "silme");
      // Açık sayfa silindiyse kendi dilinin ana sayfasına dönülüyor.
      uygula(sayfaSil(s, slug).site, aktifSlug === slug ? dilAnaSayfasi(slug, s.meta) : aktifSlug);
    },
    [aktifSlug, flush, siteRef, uygula],
  );

  /**
   * İkinci dil (lib/pages.ts · ikinciDiliAc). Dil seçici bloğu sitenin
   * dilindeki sayfalara menünün altına, ikinci dilin ana sayfası da
   * birincilin kopyası olarak açılıyor; editör o sayfaya geçiyor ki
   * kullanıcı çevirmeye başlasın.
   */
  const ikinciDilAc = useCallback(
    (kod: string) => {
      const s = siteRef.current;
      if (!s) return;
      try {
        const dilSecici = {
          id: `LanguageSwitch-${yeniKimlik()}`,
          type: "LanguageSwitch",
          props: JSON.parse(JSON.stringify(languageSwitchConfig.defaultProps ?? {})) as Record<string, unknown>,
        };
        uygula(ikinciDiliAc(s, kod, { dilSecici }), kod);
      } catch (err) {
        const anahtar = err instanceof Error ? err.message : "";
        setNotice({
          kind: "error",
          title:
            anahtar === "altLangInvalid" || anahtar === "altLangExists" || anahtar === "altLangTaken"
              ? ui(lang, anahtar)
              : hataMetni(err),
        });
      }
    },
    [lang, setNotice, siteRef, uygula],
  );

  /** İkinci dili ve bütün sayfalarını kaldırır. Onayı panel soruyor; önce sürüm alınıyor. */
  const ikinciDilKapat = useCallback(() => {
    const s = siteRef.current;
    if (!s) return;
    if (flush()) surumAl(s.id, "silme");
    const kod = ikinciDil(s.meta);
    uygula(ikinciDiliKapat(s), ikinciDildeMi(aktifSlug, kod) ? ANA_SAYFA : aktifSlug);
  }, [aktifSlug, flush, siteRef, uygula]);

  /** Sayfanın ikinci dildeki hâlini açar (varsa ona geçer) ve onu düzenlemeye başlar. */
  const ceviriAc = useCallback(
    (slug: string) => {
      const s = siteRef.current;
      if (!s) return;
      try {
        const sonuc = ceviriOlustur(s, slug);
        uygula(sonuc.site, sonuc.slug);
      } catch (err) {
        setNotice({
          kind: "error",
          title: err instanceof Error && err.message === "translationSource" ? ui(lang, "translationSource") : hataMetni(err),
        });
      }
    },
    [lang, setNotice, siteRef, uygula],
  );

  const sayfaTasiEylem = useCallback(
    (slug: string, yon: -1 | 1) => {
      const s = siteRef.current;
      if (!s) return;
      uygula(sayfaTasi(s, slug, yon), aktifSlug);
    },
    [aktifSlug, siteRef, uygula],
  );

  /**
   * Kendi bloğunu kaydeder. eskiAd: panelde düzenlenen bloğun önceki adı;
   * ad değiştiyse sayfalardaki bloklar yeni ada taşınıyor. Denetimi panel
   * yapıyor (derlenmeyen kaynak buraya gelmiyor).
   */
  const ozelKaydet = useCallback(
    (source: string, eskiAd?: string) => {
      const s = siteRef.current;
      if (!s) return;
      uygula(ozelBlokuYaz(s, source, eskiAd) as Site, aktifSlug);
    },
    [aktifSlug, siteRef, uygula],
  );

  /** Kendi bloğunu ve bütün kullanımlarını siler. Onayı panel soruyor. */
  const ozelSil = useCallback(
    (ad: string) => {
      const s = siteRef.current;
      if (!s) return;
      if (flush()) surumAl(s.id, "silme");
      uygula(ozelBlokuSil(s, ad) as Site, aktifSlug);
    },
    [aktifSlug, flush, siteRef, uygula],
  );

  /**
   * Sürüm geçmişi (lib/storage.ts). Liste panel açılınca ve her eylemden
   * sonra yeniden okunuyor; kayıt kendi başına sürüm ekleyebildiği için
   * sürekli tutulmuyor.
   */
  const [gecmis, setGecmis] = useState<SurumOzeti[]>([]);
  const gecmisiYenile = useCallback(() => {
    const id = siteRef.current?.id;
    setGecmis(id ? surumleriListele(id) : []);
  }, [siteRef]);

  /** Şu anki hâli adlı sürüm olarak sakla. Bekleyen değişiklik önce yazılıyor. */
  const surumSakla = useCallback(
    (ad: string) => {
      const s = siteRef.current;
      if (!s) return;
      flush();
      const tamam = surumAl(s.id, "adli", ad);
      setNotice(
        tamam ? { kind: "info", title: ui(lang, "historySaved") } : { kind: "error", title: ui(lang, "historyNotSaved") },
      );
      gecmisiYenile();
    },
    [flush, gecmisiYenile, lang, setNotice, siteRef],
  );

  /**
   * Bir sürüme dön. Şu anki hâl önce geçmişe ekleniyor: dönüş de geri
   * alınabiliyor. Geçmişe eklenemezse (kota) dönülmüyor; yoksa son hâl
   * hiçbir yerde kalmazdı. Açık sayfa sürümde de varsa açık kalıyor.
   */
  const surumeDon = useCallback(
    async (zaman: number) => {
      const s = siteRef.current;
      if (!s) return;
      const tarih = surumZamani(zaman, lang);
      if (!window.confirm(ui(lang, "historyRestoreConfirm", { date: tarih }))) return;
      if (!flush() || !surumAl(s.id, "donus")) {
        setNotice({ kind: "error", title: ui(lang, "historyNotSaved") });
        return;
      }
      const surum = surumSitesi(s.id, zaman);
      if (!surum) {
        setNotice({ kind: "error", title: ui(lang, "historyGone") });
        gecmisiYenile();
        return;
      }
      const { site: cozulen, eksik } = await gorselleriYukle(surum);
      setThemeTokens(cozulen.tokens);
      setLocked(cozulen.locked);
      const slug = cozulen.pages.some((p) => p.slug === aktifSlug) ? aktifSlug : ANA_SAYFA;
      uygula(cozulen, slug);
      gecmisiYenile();
      if (eksik) eksikGorselUyarisi(eksik);
      else {
        setNotice({
          kind: "info",
          title: ui(lang, "historyRestored", { date: tarih }),
          detail: ui(lang, "historyRestoredBody"),
        });
      }
    },
    [aktifSlug, eksikGorselUyarisi, flush, gecmisiYenile, lang, setNotice, siteRef, uygula],
  );

  /** Bir sürümü geçmişten sil; geri alınamadığı için sorarak. */
  const surumuSil = useCallback(
    (zaman: number) => {
      const s = siteRef.current;
      if (!s) return;
      if (!window.confirm(ui(lang, "historyDeleteConfirm", { date: surumZamani(zaman, lang) }))) return;
      surumSil(s.id, zaman);
      gecmisiYenile();
    },
    [gecmisiYenile, lang, siteRef],
  );

  return {
    site,
    guncelSite: guncelSite ?? site,
    gecmis,
    gecmisiYenile,
    surumSakla,
    surumeDon,
    surumuSil,
    reloadKey,
    ozelKaydet,
    ozelSil,
    aktifSlug,
    sayfaSec,
    sayfaEkle: sayfaEkleEylem,
    sayfaGuncelle: sayfaGuncelleEylem,
    sayfaSil: sayfaSilEylem,
    sayfaTasi: sayfaTasiEylem,
    ikinciDilAc,
    ikinciDilKapat,
    ceviriAc,
    handleChange,
    onarimiKaydet,
    handleTokens,
    handleMeta,
    sifirla,
    siteSil,
    siteAc,
    yeniSite,
    yenidenAdlandir,
    upload,
  };
}

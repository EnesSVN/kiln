import type { Data } from "@puckeditor/core";
import { type MutableRefObject, useCallback, useEffect, useState } from "react";
import { setDemoYukleyici } from "@/lib/demo-store";
import { type Lang, ui } from "@/lib/i18n";
import { GeriYuklemeHatasi } from "@/lib/import-core";
import { dosyadanSite } from "@/lib/import-site";
import { getLang } from "@/lib/lang-store";
import { lockedIds, setLocked, useLockedIds } from "@/lib/lock-store";
import { parseSite } from "@/lib/schema";
import { bozukKayit, gorselBakimi, gorselleriYukle, loadSite, openSite } from "@/lib/storage";
import { setThemeTokens } from "@/lib/theme-store";
import type { Meta, Site, Tokens } from "@/lib/types";
import { puckDataToSite } from "@/puck/adapter";
import { DEMOLAR, type SetNotice, bosSite, hataMetni } from "../edit-utils";

type Kayit = {
  siteRef: MutableRefObject<Site | null>;
  kaydet: (s: Site) => boolean;
  flush: () => void;
  scheduleSave: (s: Site) => void;
  setKayitDurumu: (d: "temiz") => void;
};

/**
 * Sitenin kendisiyle ilgili her şey: açılışta yükleme, Puck'tan gelen
 * değişiklik, tema ve sayfa bilgisi, site açma/yeni/yeniden adlandırma,
 * sıfırlama, demo ve dosyadan yükleme.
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
  const { siteRef, kaydet, flush, scheduleSave, setKayitDurumu } = kayit;
  const [site, setSite] = useState<Site | null>(null);
  // İçe aktarmada Puck'ı yeni veriyle yeniden kurmak için.
  const [reloadKey, setReloadKey] = useState(0);
  const kilitliler = useLockedIds();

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
    if (bozuk) {
      setNotice({
        kind: "error",
        title: ui(lang, "brokenRecordTitle"),
        detail: bozuk.sorunlar.join(" · "),
        action: {
          label: ui(lang, "brokenRecordDownload"),
          onClick: () =>
            indir(
              new Blob([JSON.stringify(bozuk.ham, null, 2)], {
                type: "application/json",
              }),
              "kiln-kurtarma.json",
            ),
        },
      });
    }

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
      eksikGorselUyarisi(eksik);
      // Eski kayıtlardaki gömülü görselleri depoya taşı, kullanılmayanları sil.
      void gorselBakimi();
    })();

    return () => {
      iptal = true;
    };
    // Yalnızca açılışta: dil değişince site yeniden yüklenmemeli.
  }, []);

  const handleChange = useCallback(
    (data: Data) => {
      const base = siteRef.current;
      if (!base) return;
      const next = puckDataToSite(data, base);
      // Kilit listesi editör durumu; site nesnesine burada yazılıyor ki
      // tarayıcı deposuna gitsin. Export sırasında yeniden siliniyor.
      const kilit = lockedIds();
      next.locked = kilit.length ? kilit : undefined;
      scheduleSave(next);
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
    if (!window.confirm(ui(lang, "startOverConfirm"))) return;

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
      nodes: [],
      locked: undefined,
    };
    siteRef.current = bos;
    setSite(bos);
    setReloadKey((k) => k + 1);
    kaydet(bos);
    setNotice({
      kind: "info",
      title: ui(lang, "clearedTitle"),
      detail: ui(lang, "clearedBody"),
    });
  }, [kaydet, lang, setNotice, siteRef]);

  /** Kayıtlı bir siteyi aç. Bekleyen kayıt önce diske yazılır. */
  const siteAc = useCallback(
    async (id: string) => {
      flush();
      const acilan = openSite(id);
      if (!acilan) {
        setNotice({ kind: "error", title: ui(lang, "jsonError") });
        return;
      }
      const { site: cozulen, eksik } = await gorselleriYukle(acilan);
      yerlestir(cozulen);
      setKayitDurumu("temiz");
      eksikGorselUyarisi(eksik);
    },
    [eksikGorselUyarisi, flush, lang, setKayitDurumu, setNotice, yerlestir],
  );

  /** Boş bir site — mevcut temayı devralır, kendi kimliğini alır. */
  const yeniSite = useCallback(() => {
    flush();
    const temel = siteRef.current;
    if (!temel) return;
    const yeni: Site = {
      ...temel,
      id: crypto.randomUUID(),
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
      nodes: [],
      locked: undefined,
    };
    siteRef.current = yeni;
    setSite(yeni);
    setReloadKey((k) => k + 1);
    kaydet(yeni);
  }, [flush, kaydet, lang, siteRef]);

  const yenidenAdlandir = useCallback(
    (baslik: string) => {
      const temel = siteRef.current;
      if (!temel) return;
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
      if (!ham) return;
      const parsed = parseSite(ham);
      // Yeni kimlik: demo kullanıcının kendi kaydı olur, üstüne yazabilir.
      const yeni: Site = { ...parsed, id: crypto.randomUUID() };
      yerlestir(yeni);
      kaydet(yeni);
    },
    [kaydet, yerlestir],
  );

  useEffect(() => {
    setDemoYukleyici(demoYukle, Object.keys(DEMOLAR));
    return () => setDemoYukleyici(null, []);
  }, [demoYukle]);

  /**
   * JSON ya da zip aç: studio'nun "JSON indir" dosyası, indirilen projenin
   * content/page.json'ı ya da projenin zip'inin tamamı (lib/import-site.ts).
   * Zip'te görseller de geri geliyor; yalnızca page.json'da eksik kalan
   * görsellerin sayısı söyleniyor.
   */
  const upload = useCallback(
    async (file: File) => {
      flush();
      try {
        const sonuc = await dosyadanSite(file);
        const parsed = sonuc.site;
        yerlestir(parsed);
        kaydet(parsed);
        const ayrinti = [
          ui(lang, "loadedBody", { count: parsed.nodes.length }),
          sonuc.gomulen ? ui(lang, "importImages", { count: sonuc.gomulen }) : null,
          sonuc.kopya ? ui(lang, "importCopy") : null,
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
    [flush, kaydet, lang, setNotice, yerlestir],
  );

  return {
    site,
    reloadKey,
    handleChange,
    handleTokens,
    handleMeta,
    sifirla,
    siteAc,
    yeniSite,
    yenidenAdlandir,
    upload,
  };
}

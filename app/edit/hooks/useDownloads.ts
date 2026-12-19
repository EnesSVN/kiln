import { type MutableRefObject, useCallback, useEffect, useState } from "react";
import type { ProjeTuru } from "@/lib/export";
import { type Lang, ui } from "@/lib/i18n";
import { SiteSchema, sorunSatiri } from "@/lib/schema";
import { cozulmemisGorsel } from "@/lib/storage";
import type { Site } from "@/lib/types";
import { type SetNotice, fileName, hataMetni } from "../edit-utils";

/** Seçilen proje türü tarayıcıda hatırlanıyor; site verisinin parçası değil. */
const TUR_ANAHTARI = "kiln:proje-turu";

/** İndirme adresi bu kadar süre geçerli kalıyor (yavaş tarayıcılar için). */
const INDIRME_ADRESI_MS = 40_000;

/** İndirmeler: site JSON'u ve projenin zip'i (Next.js ya da Astro). */
export function useDownloads(
  siteRef: MutableRefObject<Site | null>,
  lang: Lang,
  setNotice: SetNotice,
) {
  const [busy, setBusy] = useState(false);
  const [projeTuru, setProjeTuruDurumu] = useState<ProjeTuru>("next");

  // localStorage yalnızca istemcide var; ilk render'dan sonra okunuyor.
  useEffect(() => {
    try {
      if (localStorage.getItem(TUR_ANAHTARI) === "astro") setProjeTuruDurumu("astro");
    } catch {
      // Depo kapalıysa varsayılan (Next.js) kalır.
    }
  }, []);

  const setProjeTuru = useCallback((tur: ProjeTuru) => {
    setProjeTuruDurumu(tur);
    try {
      localStorage.setItem(TUR_ANAHTARI, tur);
    } catch {
      // Hatırlanmasa da bu indirme seçilen türle yapılır.
    }
  }, []);

  /*
    Bağlantı belgeye ekleniyor ve adres hemen iptal edilmiyor.

    click()'ten hemen sonra revokeObjectURL çağrılıyordu ve <a> belgeye
    hiç eklenmiyordu: Safari ve bazı Firefox sürümleri indirmeyi
    başlatmadan adres geçersiz oluyor, hiçbir şey inmiyordu.
  */
  const indir = useCallback((blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), INDIRME_ADRESI_MS);
  }, []);

  const downloadJson = useCallback(() => {
    const current = siteRef.current;
    if (!current) return;
    // JSON yine de iniyor (yedek); ama yüklenemeyen görseller dosyada yalnızca
    // başvuru olarak duruyor, başka tarayıcıda açılınca görünmeyecek.
    const eksik = cozulmemisGorsel(current);
    if (eksik) {
      setNotice({
        kind: "error",
        title: ui(lang, "imagesMissingTitle", { count: eksik }),
        detail: ui(lang, "jsonMissingImages"),
      });
    }
    indir(
      new Blob([JSON.stringify(current, null, 2)], {
        type: "application/json",
      }),
      fileName(current.meta.title),
    );
  }, [indir, lang, setNotice, siteRef]);

  /** `tur` verilirse o türde iner ve seçim hatırlanır (menüden doğrudan seçim). */
  const downloadProject = useCallback(async (tur?: ProjeTuru) => {
    const current = siteRef.current;
    const hedefTur = tur ?? projeTuru;
    if (tur && tur !== projeTuru) setProjeTuru(tur);
    if (!current) return;

    // Tarayıcı deposundan geri gelmeyen görsel çıktıya kırık yol olarak
    // gitmesin: önce kullanıcının dilinde söyle.
    const eksik = cozulmemisGorsel(current);
    if (eksik) {
      setNotice({
        kind: "error",
        title: ui(lang, "imagesMissingTitle", { count: eksik }),
        detail: ui(lang, "imagesMissingBody"),
      });
      return;
    }

    /*
      Şemadan geçmeyen site indirilmiyor: indirilen proje derlenmez ya da
      editöre geri yüklenemezdi. Geçen site ŞEMANIN çıktısıyla indiriliyor
      (uzun başlık kesilmiş, eksik varsayılanlar dolmuş).
    */
    const dogrulanan = SiteSchema.safeParse(current);
    if (!dogrulanan.success) {
      setNotice({
        kind: "error",
        title: ui(lang, "exportInvalid"),
        detail: dogrulanan.error.issues
          .slice(0, 4)
          .map(sorunSatiri)
          .join(" · "),
      });
      return;
    }

    setBusy(true);
    try {
      // Dışa aktarma kodu (blok kaynakları, şablonlar, zip) yüzlerce KB;
      // editör açılırken değil, ilk indirmede yükleniyor. Yüklenemezse
      // aşağıdaki hata bildirimi gösteriliyor.
      const { exportFileName, exportSite } = await import("@/lib/export");
      indir(await exportSite(dogrulanan.data, hedefTur), exportFileName(current, hedefTur));
    } catch (err) {
      setNotice({
        kind: "error",
        title: ui(lang, "exportError"),
        detail: hataMetni(err),
      });
    } finally {
      setBusy(false);
    }
  }, [indir, lang, projeTuru, setNotice, setProjeTuru, siteRef]);

  return { busy, indir, downloadJson, downloadProject, projeTuru, setProjeTuru };
}

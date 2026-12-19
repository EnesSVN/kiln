import { type MutableRefObject, useCallback, useEffect, useState } from "react";
import type { ProjectType } from "@/lib/export";
import { type Lang, ui } from "@/lib/i18n";
import { SiteSchema, issueLine } from "@/lib/schema";
import { unresolvedImageCount } from "@/lib/storage";
import type { Site } from "@/lib/types";
import { type SetNotice, fileName, errorMessage } from "../edit-utils";

/** Seçilen proje türü tarayıcıda hatırlanıyor; site verisinin parçası değil. */
const TYPE_KEY = "kiln:proje-turu";

/** İndirme adresi bu kadar süre geçerli kalıyor (yavaş tarayıcılar için). */
const DOWNLOAD_URL_TTL_MS = 40_000;

/** İndirmeler: site JSON'u ve projenin zip'i (Next.js ya da Astro). */
export function useDownloads(
  siteRef: MutableRefObject<Site | null>,
  lang: Lang,
  setNotice: SetNotice,
) {
  const [busy, setBusy] = useState(false);
  const [projectType, setProjectTypeState] = useState<ProjectType>("next");

  // localStorage yalnızca istemcide var; ilk render'dan sonra okunuyor.
  useEffect(() => {
    try {
      if (localStorage.getItem(TYPE_KEY) === "astro") setProjectTypeState("astro");
    } catch {
      // Depo kapalıysa varsayılan (Next.js) kalır.
    }
  }, []);

  const setProjectType = useCallback((kind: ProjectType) => {
    setProjectTypeState(kind);
    try {
      localStorage.setItem(TYPE_KEY, kind);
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
  const download = useCallback((blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_TTL_MS);
  }, []);

  const downloadJson = useCallback(() => {
    const current = siteRef.current;
    if (!current) return;
    // JSON yine de iniyor (yedek); ama yüklenemeyen görseller dosyada yalnızca
    // başvuru olarak duruyor, başka tarayıcıda açılınca görünmeyecek.
    const missing = unresolvedImageCount(current);
    if (missing) {
      setNotice({
        kind: "error",
        title: ui(lang, "imagesMissingTitle", { count: missing }),
        detail: ui(lang, "jsonMissingImages"),
      });
    }
    download(
      new Blob([JSON.stringify(current, null, 2)], {
        type: "application/json",
      }),
      fileName(current.meta.title),
    );
  }, [download, lang, setNotice, siteRef]);

  /** `tur` verilirse o türde iner ve seçim hatırlanır (menüden doğrudan seçim). */
  const downloadProject = useCallback(async (kind?: ProjectType) => {
    const current = siteRef.current;
    const targetKind = kind ?? projectType;
    if (kind && kind !== projectType) setProjectType(kind);
    if (!current) return;

    // Tarayıcı deposundan geri gelmeyen görsel çıktıya kırık yol olarak
    // gitmesin: önce kullanıcının dilinde söyle.
    const missing = unresolvedImageCount(current);
    if (missing) {
      setNotice({
        kind: "error",
        title: ui(lang, "imagesMissingTitle", { count: missing }),
        detail: ui(lang, "imagesMissingBody"),
      });
      return;
    }

    /*
      Şemadan geçmeyen site indirilmiyor: indirilen proje derlenmez ya da
      editöre geri yüklenemezdi. Geçen site ŞEMANIN çıktısıyla indiriliyor
      (uzun başlık kesilmiş, eksik varsayılanlar dolmuş).
    */
    const validated = SiteSchema.safeParse(current);
    if (!validated.success) {
      setNotice({
        kind: "error",
        title: ui(lang, "exportInvalid"),
        detail: validated.error.issues
          .slice(0, 4)
          .map(issueLine)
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
      download(await exportSite(validated.data, targetKind), exportFileName(current, targetKind));
    } catch (err) {
      setNotice({
        kind: "error",
        title: ui(lang, "exportError"),
        detail: errorMessage(err),
      });
    } finally {
      setBusy(false);
    }
  }, [download, lang, projectType, setNotice, setProjectType, siteRef]);

  return { busy, download, downloadJson, downloadProject, projectType, setProjectType };
}

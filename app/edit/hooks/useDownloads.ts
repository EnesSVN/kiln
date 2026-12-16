import { type MutableRefObject, useCallback, useEffect, useState } from "react";
import { type ProjeTuru, exportFileName, exportSite } from "@/lib/export";
import { type Lang, ui } from "@/lib/i18n";
import { cozulmemisGorsel } from "@/lib/storage";
import type { Site } from "@/lib/types";
import { type SetNotice, fileName, hataMetni } from "../edit-utils";

/** Seçilen proje türü tarayıcıda hatırlanıyor; site verisinin parçası değil. */
const TUR_ANAHTARI = "kiln:proje-turu";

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

  const indir = useCallback((blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const downloadJson = useCallback(() => {
    const current = siteRef.current;
    if (!current) return;
    indir(
      new Blob([JSON.stringify(current, null, 2)], {
        type: "application/json",
      }),
      fileName(current.meta.title),
    );
  }, [indir, siteRef]);

  const downloadProject = useCallback(async () => {
    const current = siteRef.current;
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

    setBusy(true);
    try {
      indir(await exportSite(current, projeTuru), exportFileName(current, projeTuru));
    } catch (err) {
      setNotice({
        kind: "error",
        title: ui(lang, "exportError"),
        detail: hataMetni(err),
      });
    } finally {
      setBusy(false);
    }
  }, [indir, lang, projeTuru, setNotice, siteRef]);

  return { busy, indir, downloadJson, downloadProject, projeTuru, setProjeTuru };
}

import { type MutableRefObject, useCallback, useState } from "react";
import { exportFileName, exportSite } from "@/lib/export";
import { type Lang, ui } from "@/lib/i18n";
import { cozulmemisGorsel } from "@/lib/storage";
import type { Site } from "@/lib/types";
import { type SetNotice, fileName, hataMetni } from "../edit-utils";

/** İndirmeler: site JSON'u ve Next.js projesinin zip'i. */
export function useDownloads(
  siteRef: MutableRefObject<Site | null>,
  lang: Lang,
  setNotice: SetNotice,
) {
  const [busy, setBusy] = useState(false);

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
      indir(await exportSite(current), exportFileName(current));
    } catch (err) {
      setNotice({
        kind: "error",
        title: ui(lang, "exportError"),
        detail: hataMetni(err),
      });
    } finally {
      setBusy(false);
    }
  }, [indir, lang, setNotice, siteRef]);

  return { busy, indir, downloadJson, downloadProject };
}

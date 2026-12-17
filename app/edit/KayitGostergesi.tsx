import { type Lang, ui } from "@/lib/i18n";

/*
  "yazılıyor" durumu yoktu: kayıt senkron (localStorage), durum aynı
  karede "temiz"e dönüyor ve gösterge onu hiç çizmiyordu.
*/
export type KayitDurumu = "temiz" | "kirli" | "hata";

/**
 * Kaydetme göstergesi.
 *
 * localStorage'a yazan bir üründe kullanıcının en çok merak ettiği şey bu:
 * önceden 500 ms'lik debounce tamamen sessiz çalışıyordu ve çalışmanın
 * saklanıp saklanmadığına dair hiçbir işaret yoktu.
 */
export function KayitGostergesi({
  durum,
  sonKayit,
  lang,
}: {
  durum: KayitDurumu;
  sonKayit: string | null;
  lang: Lang;
}) {
  const nokta =
    durum === "hata" ? "#c0392b" : durum === "temiz" ? "#2f9e44" : "#d9a441";
  const metin =
    durum === "hata"
      ? ui(lang, "saveFailed")
      : durum === "kirli"
        ? ui(lang, "saveDirty")
        : sonKayit
          ? ui(lang, "saveSavedAt", { time: sonKayit })
          : ui(lang, "saveIdle");

  return (
    <span
      className="flex items-center gap-1.5 whitespace-nowrap px-1 text-[12px] text-[#5c6672]"
      role="status"
      aria-live="polite"
    >
      <span
        aria-hidden="true"
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ background: nokta }}
      />
      {metin}
    </span>
  );
}

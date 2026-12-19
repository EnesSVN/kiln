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
  const nokta = durum === "hata" ? "#d92d20" : durum === "temiz" ? "#12b76a" : "#f79009";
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
      className={`flex min-w-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 text-[12px] ${
        durum === "hata" ? "bg-[#fef3f2] font-medium text-[#b42318]" : "text-[#71717a]"
      }`}
      role="status"
      aria-live="polite"
      title={metin}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: nokta }} />
      <span className="sr-only lg:not-sr-only lg:truncate">{metin}</span>
    </span>
  );
}

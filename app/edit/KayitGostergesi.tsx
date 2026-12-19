import { type Lang, ui } from "@/lib/i18n";

/*
  "yazılıyor" durumu yoktu: kayıt senkron (localStorage), durum aynı
  karede "temiz"e dönüyor ve gösterge onu hiç çizmiyordu.
*/
export type SaveStatus = "clean" | "dirty" | "error";

/**
 * Kaydetme göstergesi.
 *
 * localStorage'a yazan bir üründe kullanıcının en çok merak ettiği şey bu:
 * önceden 500 ms'lik debounce tamamen sessiz çalışıyordu ve çalışmanın
 * saklanıp saklanmadığına dair hiçbir işaret yoktu.
 */
export function SaveIndicator({
  status,
  lastSaved,
  lang,
}: {
  status: SaveStatus;
  lastSaved: string | null;
  lang: Lang;
}) {
  const dot = status === "error" ? "#d92d20" : status === "clean" ? "#12b76a" : "#f79009";
  const text =
    status === "error"
      ? ui(lang, "saveFailed")
      : status === "dirty"
        ? ui(lang, "saveDirty")
        : lastSaved
          ? ui(lang, "saveSavedAt", { time: lastSaved })
          : ui(lang, "saveIdle");

  return (
    <span
      className={`flex min-w-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 text-[12px] ${
        status === "error" ? "bg-[#fef3f2] font-medium text-[#b42318]" : "text-[#71717a]"
      }`}
      role="status"
      aria-live="polite"
      title={text}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: dot }} />
      <span className="sr-only lg:not-sr-only lg:truncate">{text}</span>
    </span>
  );
}

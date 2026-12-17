import { useState } from "react";
import { type Lang, ui } from "@/lib/i18n";
import type { SurumOzeti } from "@/lib/storage";
import { buttonClass, primaryButtonClass } from "./edit-utils";

/**
 * Sürüm geçmişi paneli — sitenin eski hâlleri, adlı sürüm alma, bir
 * hâline dönme ve sürüm silme.
 *
 * Sürümler lib/storage.ts'te; panel listeyi ve formu tutuyor, eylemler
 * sayfanın kancalarından geliyor (useSiteActions). Liste dışarıdan
 * veriliyor: bir sürüme dönülünce ya da sürüm alınınca sayfa onu yeniliyor.
 */
const section = "border-b border-[#e6e9ec] px-4 py-4";
const hint = "text-[11px] leading-snug text-[#8b949e]";
const control =
  "w-full rounded border border-[#c3c8ce] bg-white px-2 py-1.5 text-[13px] text-[#181818] outline-none focus:border-[#181818]";
const kucukDugme = "rounded px-1.5 py-0.5 text-[12px] text-[#6b7480] hover:bg-[#eceff2]";

/** Kendiliğinden alınan sürümlerin nedeni; otomatik ve adlı sürümde etiket yok ya da ad var. */
const TUR_ETIKETI = {
  donus: "historyBeforeRestore",
  sifirlama: "historyBeforeStartOver",
  silme: "historyBeforeDelete",
} as const;

/** "Bugün 14:05", "Dün 18:40", daha eskisi "12 Ara 2026 09:30". */
export function surumZamani(zaman: number, lang: Lang, simdi = new Date()): string {
  const yer = lang === "tr" ? "tr-TR" : "en-GB";
  const t = new Date(zaman);
  const saat = t.toLocaleTimeString(yer, { hour: "2-digit", minute: "2-digit" });
  const gun = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const fark = Math.round((gun(simdi) - gun(t)) / 86400000);
  if (fark === 0) return ui(lang, "historyToday", { time: saat });
  if (fark === 1) return ui(lang, "historyYesterday", { time: saat });
  return t.toLocaleString(yer, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function GecmisPanel({
  lang,
  surumler,
  onSave,
  onRestore,
  onDelete,
  onClose,
}: {
  lang: Lang;
  surumler: SurumOzeti[];
  onSave: (ad: string) => void;
  onRestore: (zaman: number) => void;
  onDelete: (zaman: number) => void;
  onClose: () => void;
}) {
  const [ad, setAd] = useState("");

  return (
    <aside className="flex h-full w-[300px] shrink-0 flex-col overflow-y-auto border-l border-[#e6e9ec] bg-[#fbfbfc]">
      <header className="flex items-center justify-between border-b border-[#e6e9ec] px-4 py-3">
        <h2 className="text-[13px] font-semibold text-[#181818]">{ui(lang, "historyTitle")}</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded px-2 py-1 text-[12px] text-[#6b7480] hover:bg-[#eceff2]"
        >
          {ui(lang, "close")}
        </button>
      </header>

      <form
        className={`${section} flex flex-col gap-2`}
        onSubmit={(e) => {
          e.preventDefault();
          onSave(ad);
          setAd("");
        }}
      >
        <p className={hint}>{ui(lang, "historyIntro")}</p>
        <label className="flex flex-col gap-1">
          <span className="text-[12px] text-[#181818]">{ui(lang, "historyName")}</span>
          <input className={control} value={ad} maxLength={60} onChange={(e) => setAd(e.currentTarget.value)} />
        </label>
        <button type="submit" className={primaryButtonClass}>
          {ui(lang, "historySave")}
        </button>
      </form>

      {surumler.length ? (
        <ol className="flex flex-col">
          {surumler.map((s) => {
            const zaman = surumZamani(s.zaman, lang);
            const etiket = s.ad ?? (s.tur in TUR_ETIKETI ? ui(lang, TUR_ETIKETI[s.tur as keyof typeof TUR_ETIKETI]) : null);
            return (
              <li key={s.zaman} className={`${section} flex flex-col gap-1`}>
                <span className="text-[13px] font-medium text-[#181818]">{zaman}</span>
                {etiket ? <span className="text-[12px] text-[#181818]">{etiket}</span> : null}
                <span className={hint}>
                  {s.baslik ? `${s.baslik} · ` : ""}
                  {ui(lang, "historySummary", { pages: s.sayfa, blocks: s.blok })}
                </span>
                <span className="mt-1 flex items-center justify-between">
                  <button type="button" className={buttonClass} onClick={() => onRestore(s.zaman)}>
                    {ui(lang, "historyRestore")}
                  </button>
                  <button type="button" className={kucukDugme} onClick={() => onDelete(s.zaman)}>
                    {ui(lang, "historyDelete")}
                  </button>
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className={`${section} ${hint}`}>{ui(lang, "historyEmpty")}</p>
      )}
    </aside>
  );
}

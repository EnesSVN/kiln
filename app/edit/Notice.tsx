import { type Lang, ui } from "@/lib/i18n";
import { BilgiIkon, KapatIkon, UyariIkon } from "./ikonlar";

/**
 * Editörün bildirimi. alert() yerine.
 *
 * Eskiden üst çubuğun üstünde tam genişlikte şeritti: iki şerit ve çubuk
 * ekranın üstünden ~240 px alıyor, editörü aşağı itiyordu. Artık sağ altta
 * yüzen bir kart; düzeni itmiyor. Sayfa onları üst üste diziyor (page.tsx).
 *
 * error   kırmızı: bir şey yapılamadı (kayıt, indirme, içe aktarma)
 * warn    amber: sayfada kontrol edilecek bir şey var (ölü bağlantı, h1)
 * info    nötr: bilgi; birkaç saniye sonra kendiliğinden kapanıyor
 */
export type NoticeKind = "error" | "warn" | "info";

const RENK: Record<NoticeKind, { kutu: string; simge: string }> = {
  error: { kutu: "border-[#fecdca] bg-[#fffbfa]", simge: "text-[#d92d20]" },
  warn: { kutu: "border-[#fedf89] bg-[#fffcf5]", simge: "text-[#dc6803]" },
  info: { kutu: "border-[#e4e4e7] bg-white", simge: "text-[#4f46e5]" },
};

export function Notice({
  kind,
  title,
  detail,
  lang,
  action,
  actions = [],
  onClose,
}: {
  kind: NoticeKind;
  title: string;
  detail?: string;
  lang: Lang;
  /** Bildirimin içinden çalıştırılabilen tek eylem — örn. bozuk kaydı indir. */
  action?: { label: string; onClick: () => void };
  /** `action`'dan sonra gelen ikincil eylemler. */
  actions?: { label: string; onClick: () => void }[];
  onClose: () => void;
}) {
  const r = RENK[kind];
  const eylemler = [...(action ? [action] : []), ...actions];

  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={`kiln-bildirim pointer-events-auto flex w-full items-start gap-3 rounded-xl border p-3.5 text-[13px] text-[#18181b] shadow-[0_10px_30px_-10px_rgba(24,24,27,0.3)] ${r.kutu}`}
    >
      <span className={`mt-0.5 shrink-0 ${r.simge}`}>
        {kind === "info" ? <BilgiIkon boyut={18} /> : <UyariIkon boyut={18} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-snug">{title}</p>
        {detail ? (
          <p className="mt-1 max-h-[7.5em] overflow-y-auto break-words text-[12px] leading-relaxed text-[#52525b]">
            {detail}
          </p>
        ) : null}
        {eylemler.length ? (
          <div className="mt-2.5 flex flex-wrap gap-2">
            {eylemler.map((a) => (
              <button
                key={a.label}
                type="button"
                onClick={a.onClick}
                className="rounded-lg border border-[#e4e4e7] bg-white px-2.5 py-1 text-[12px] font-medium text-[#18181b] hover:bg-[#f4f4f5]"
              >
                {a.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={ui(lang, "close")}
        title={ui(lang, "close")}
        className="-m-1 shrink-0 rounded-md p-1 text-[#a1a1aa] hover:bg-black/5 hover:text-[#52525b]"
      >
        <KapatIkon boyut={16} />
      </button>
    </div>
  );
}

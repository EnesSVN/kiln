"use client";

import Link from "next/link";
import { ui } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";

/**
 * Demo listesinin arayüz kabuğu.
 *
 * Sayfanın kendisi sunucu bileşeni kalıyor — demo JSON'ları istemci
 * paketine girmesin. Yalnızca çeviri ve gezinme burada, çünkü arayüz dili
 * localStorage'da ve sunucu onu göremiyor.
 *
 * Eskiden yalnızca ad ve adres vardı; sitelerin neye benzediği
 * görünmüyordu. Her kart sitenin ilk fotoğrafını kapak olarak gösteriyor.
 */
export function PreviewListesi({
  demolar,
}: {
  demolar: { id: string; baslik: string; aciklama: string; sayfa: number; blok: number; kapak?: string }[];
}) {
  const lang = useLang();

  return (
    <main className="min-h-screen bg-[#fafafa] font-sans text-[#18181b]">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-5 py-12 sm:px-8 sm:py-16">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <h1 className="text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">{ui(lang, "previewsTitle")}</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-[#52525b]">{ui(lang, "previewsLead")}</p>
          </div>
          {/* Buraya gelen kullanıcının çıkışı yoktu; tek yol geri düğmesiydi. */}
          <Link
            href="/edit"
            className="inline-flex h-10 shrink-0 items-center self-start rounded-lg bg-[#18181b] px-4 text-sm font-medium text-white hover:bg-[#27272a] sm:self-auto"
          >
            {ui(lang, "backToEditor")}
          </Link>
        </div>
        <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {demolar.map((d) => (
            <li key={d.id}>
              <Link
                href={`/preview/${d.id}`}
                className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#e4e4e7] bg-white transition-shadow hover:shadow-[0_18px_40px_-20px_rgba(24,24,27,0.35)]"
              >
                <span className="block aspect-[16/10] overflow-hidden bg-[#f4f4f5]">
                  {d.kapak ? (
                    <img
                      src={d.kapak}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  ) : null}
                </span>
                <span className="flex flex-1 flex-col gap-2 p-5">
                  <span className="text-[16px] font-semibold leading-snug">{d.baslik}</span>
                  {d.aciklama ? (
                    <span className="line-clamp-2 text-[13px] leading-relaxed text-[#52525b]">{d.aciklama}</span>
                  ) : null}
                  <span className="mt-auto pt-2 text-[12px] text-[#a1a1aa]">
                    {ui(lang, "pageCount", { count: d.sayfa })} · {ui(lang, "blockCount", { count: d.blok })}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

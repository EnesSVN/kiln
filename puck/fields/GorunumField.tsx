import { FieldLabel, type CustomFieldRender } from "@puckeditor/core";
import { useState } from "react";
import { alan, type AlanKey } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { useThemeTokens } from "@/lib/theme-store";
import type { Gorunum } from "@/lib/types";

/**
 * Her bloğun "Görünüm" grubu: zemin, hiza, köşe, yazı boyu, genişlik.
 *
 * Her satırda birkaç hazır seçenek ve "Özel" var. Hazır seçenek tek
 * tıkla tutarlı bir sonuç veriyor; Özel serbest değer açıyor (renk seçici
 * ya da sayı). Hiçbir şey seçilmemiş satır temadan geliyor ve kayda
 * yazılmıyor. Değerlerin sayfaya nasıl yansıdığı: lib/gorunum.ts.
 */

type Deger = Gorunum | undefined;

const chip = "rounded-md border px-2 py-1 text-[12px] font-medium transition-colors";
const secili = "border-[#181818] bg-[#181818] text-white";
const bos = "border-[#d8dde2] bg-white text-[#181818] hover:border-[#9aa3ad]";
const sayiKutusu =
  "w-20 rounded border border-[#c3c8ce] bg-white px-2 py-1 text-[13px] text-[#181818] outline-none focus:border-[#1d1d1d]";

/** Boş anahtarları atar; hepsi boşsa undefined (kayda hiç yazılmaz). */
function temizle(g: Gorunum): Deger {
  const out = Object.fromEntries(
    Object.entries(g).filter(([, v]) => v !== undefined && v !== "" && v !== null),
  ) as Gorunum;
  return Object.keys(out).length ? out : undefined;
}

type Secenek<T> = { etiket: AlanKey; deger: T | undefined };

function Satir<T extends string | number>({
  baslik,
  secenekler,
  deger,
  sec,
  ozel,
  readOnly,
}: {
  baslik: AlanKey;
  secenekler: Secenek<T>[];
  deger: T | undefined;
  sec: (v: T | undefined) => void;
  /** Özel değer düzenleyicisi; verilmezse satırda Özel yok. */
  ozel?: { acik: boolean; ac: () => void; icerik: React.ReactNode };
  readOnly?: boolean;
}) {
  const lang = useLang();
  const hazirSecili = secenekler.some((s) => s.deger === deger);
  return (
    <div className="mb-3">
      <div className="mb-1 text-[12px] font-medium text-[#5a6470]">{alan(lang, baslik)}</div>
      <div className="flex flex-wrap gap-1">
        {secenekler.map((s) => (
          <button
            key={s.etiket}
            type="button"
            aria-label={`${alan(lang, baslik)}: ${alan(lang, s.etiket)}`}
            disabled={readOnly}
            aria-pressed={!ozel?.acik && s.deger === deger}
            onClick={() => sec(s.deger)}
            className={`${chip} ${!ozel?.acik && s.deger === deger ? secili : bos}`}
          >
            {alan(lang, s.etiket)}
          </button>
        ))}
        {ozel ? (
          <button
            type="button"
            aria-label={`${alan(lang, baslik)}: ${alan(lang, "gorOzel")}`}
            disabled={readOnly}
            aria-pressed={ozel.acik || (!hazirSecili && deger !== undefined)}
            onClick={ozel.ac}
            className={`${chip} ${ozel.acik || (!hazirSecili && deger !== undefined) ? secili : bos}`}
          >
            {alan(lang, "gorOzel")}
          </button>
        ) : null}
      </div>
      {ozel && (ozel.acik || (!hazirSecili && deger !== undefined)) ? (
        <div className="mt-2 flex items-center gap-2">{ozel.icerik}</div>
      ) : null}
    </div>
  );
}

function SayiGirisi({
  deger,
  en,
  ust,
  birim,
  degis,
  readOnly,
}: {
  deger: number;
  en: number;
  ust: number;
  birim: string;
  degis: (n: number) => void;
  readOnly?: boolean;
}) {
  return (
    <>
      <input
        type="range"
        min={en}
        max={ust}
        value={deger}
        disabled={readOnly}
        onChange={(e) => degis(Number(e.currentTarget.value))}
        className="flex-1"
      />
      <input
        type="number"
        min={en}
        max={ust}
        value={deger}
        disabled={readOnly}
        onChange={(e) => {
          const n = Number(e.currentTarget.value);
          if (Number.isFinite(n)) degis(Math.min(ust, Math.max(en, n)));
        }}
        className={sayiKutusu}
      />
      <span className="text-[12px] text-[#5a6470]">{birim}</span>
    </>
  );
}

const ZEMINLER: Secenek<string>[] = [
  { etiket: "gorTema", deger: undefined },
  { etiket: "gorYuzey", deger: "yuzey" },
  { etiket: "gorVurgu", deger: "vurgu" },
  { etiket: "gorTers", deger: "ters" },
];
const HIZALAR: Secenek<"orta" | "sag">[] = [
  { etiket: "gorSol", deger: undefined },
  { etiket: "gorOrta", deger: "orta" },
  { etiket: "gorSag", deger: "sag" },
];
const KOSELER: Secenek<number>[] = [
  { etiket: "gorTema", deger: undefined },
  { etiket: "gorKoseYok", deger: 0 },
  { etiket: "gorKoseAz", deger: 6 },
  { etiket: "gorKoseCok", deger: 24 },
];
const YAZILAR: Secenek<number>[] = [
  { etiket: "gorKucuk", deger: 85 },
  { etiket: "gorTema", deger: undefined },
  { etiket: "gorBuyuk", deger: 115 },
  { etiket: "gorCokBuyuk", deger: 135 },
];
const GENISLIKLER: Secenek<number>[] = [
  { etiket: "gorTema", deger: undefined },
  { etiket: "gorDar", deger: 760 },
  { etiket: "gorGenis", deger: 1440 },
  { etiket: "gorTam", deger: 0 },
];

export const GorunumField: CustomFieldRender<Deger> = ({ field, value, onChange, readOnly }) => {
  const lang = useLang();
  const tokens = useThemeTokens();
  const g: Gorunum = value && typeof value === "object" ? value : {};
  const [ozelAcik, setOzelAcik] = useState<Partial<Record<keyof Gorunum, boolean>>>({});
  const yaz = (k: keyof Gorunum, v: unknown) => {
    setOzelAcik((o) => ({ ...o, [k]: false }));
    onChange(temizle({ ...g, [k]: v }));
  };
  const ozelYaz = (k: keyof Gorunum, v: unknown) => onChange(temizle({ ...g, [k]: v }));
  const ozelAc = (k: keyof Gorunum, baslangic: unknown) => {
    setOzelAcik((o) => ({ ...o, [k]: true }));
    if (g[k] === undefined) ozelYaz(k, baslangic);
  };

  const zeminHex = typeof g.zemin === "string" && g.zemin.startsWith("#") ? g.zemin : undefined;

  return (
    <FieldLabel label={field.label ?? "Görünüm"}>
      <Satir
        baslik="gorZemin"
        secenekler={ZEMINLER}
        deger={g.zemin}
        sec={(v) => yaz("zemin", v)}
        readOnly={readOnly}
        ozel={{
          acik: !!ozelAcik.zemin,
          ac: () => ozelAc("zemin", zeminHex ?? tokens?.colors.primary ?? "#1f2937"),
          icerik: (
            <label className="flex items-center gap-2 text-[12px] text-[#5a6470]">
              <input
                type="color"
                value={zeminHex ?? "#1f2937"}
                disabled={readOnly}
                onChange={(e) => ozelYaz("zemin", e.currentTarget.value)}
                className="h-8 w-10 cursor-pointer rounded border border-[#c3c8ce]"
              />
              {alan(lang, "gorRenk")}
            </label>
          ),
        }}
      />
      <Satir
        baslik="gorHiza"
        secenekler={HIZALAR}
        deger={g.hiza === "sol" ? undefined : g.hiza}
        sec={(v) => yaz("hiza", v)}
        readOnly={readOnly}
      />
      <Satir
        baslik="gorKose"
        secenekler={KOSELER}
        deger={g.kose}
        sec={(v) => yaz("kose", v)}
        readOnly={readOnly}
        ozel={{
          acik: !!ozelAcik.kose,
          ac: () => ozelAc("kose", tokens?.radius ?? 8),
          icerik: (
            <SayiGirisi
              deger={g.kose ?? tokens?.radius ?? 8}
              en={0}
              ust={64}
              birim="px"
              degis={(n) => ozelYaz("kose", n)}
              readOnly={readOnly}
            />
          ),
        }}
      />
      <Satir
        baslik="gorYazi"
        secenekler={YAZILAR}
        deger={g.yazi === 100 ? undefined : g.yazi}
        sec={(v) => yaz("yazi", v)}
        readOnly={readOnly}
        ozel={{
          acik: !!ozelAcik.yazi,
          ac: () => ozelAc("yazi", 110),
          icerik: (
            <SayiGirisi
              deger={g.yazi ?? 100}
              en={50}
              ust={200}
              birim="%"
              degis={(n) => ozelYaz("yazi", n)}
              readOnly={readOnly}
            />
          ),
        }}
      />
      <Satir
        baslik="gorGenislik"
        secenekler={GENISLIKLER}
        deger={g.genislik}
        sec={(v) => yaz("genislik", v)}
        readOnly={readOnly}
        ozel={{
          acik: !!ozelAcik.genislik,
          ac: () => ozelAc("genislik", 1000),
          icerik: (
            <SayiGirisi
              deger={g.genislik || 1200}
              en={320}
              ust={2400}
              birim="px"
              degis={(n) => ozelYaz("genislik", n)}
              readOnly={readOnly}
            />
          ),
        }}
      />
      {value !== undefined ? (
        <button
          type="button"
          disabled={readOnly}
          onClick={() => {
            setOzelAcik({});
            onChange(undefined);
          }}
          className="text-[12px] text-[#5a6470] underline hover:text-[#181818]"
        >
          {alan(lang, "gorSifirla")}
        </button>
      ) : null}
    </FieldLabel>
  );
};

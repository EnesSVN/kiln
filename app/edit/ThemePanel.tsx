import { useEffect, useState } from "react";
import { FONT_CATALOG, FONT_KEYS } from "@/lib/fonts";
import { ui, type UIKey } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { PRESETS } from "@/lib/presets";
import { gecerliRenk } from "@/lib/tokens-core.mjs";
import type { Density, Tokens } from "@/lib/types";

/**
 * Tema paneli. Token'ların tamamı buradan yönetiliyor.
 *
 * Bloklara serbest CSS verilmediği için kullanıcı buradan siteyi
 * "bozamaz" — sadece sistemin izin verdiği eksenlerde oynayabilir.
 */
// Etiketler i18n anahtarı tutuyor; metin render sırasında seçiliyor.
const COLOR_FIELDS: { key: keyof Tokens["colors"]; k: UIKey; ipucu: UIKey }[] = [
  { key: "bg", k: "themeColorBg", ipucu: "themeHintBg" },
  { key: "fg", k: "themeColorFg", ipucu: "themeHintFg" },
  { key: "muted", k: "themeColorMuted", ipucu: "themeHintMuted" },
  { key: "primary", k: "themeColorPrimary", ipucu: "themeHintPrimary" },
  { key: "primaryFg", k: "themeColorPrimaryFg", ipucu: "themeHintPrimaryFg" },
  { key: "border", k: "themeColorBorder", ipucu: "themeHintBorder" },
];

const SCALE_FIELDS: { key: keyof Tokens["scale"]; k: UIKey; min: number; max: number }[] = [
  { key: "h1", k: "themeH1", min: 28, max: 84 },
  { key: "h2", k: "themeH2", min: 22, max: 56 },
  { key: "h3", k: "themeH3", min: 16, max: 36 },
  { key: "body", k: "themeBody", min: 13, max: 22 },
];

const DENSITIES: { key: Density; k: UIKey }[] = [
  { key: "compact", k: "themeDensityCompact" },
  { key: "normal", k: "themeDensityNormal" },
  { key: "wide", k: "themeDensityWide" },
];

/** Preset kimliği -> i18n anahtarı. */
const PRESET_ANAHTAR: Record<string, UIKey> = {
  sade: "presetSade",
  sicak: "presetSicak",
  koyu: "presetKoyu",
  kurumsal: "presetKurumsal",
};

const section = "border-b border-[#ececee] px-5 py-5";
const legend = "mb-3 text-[11px] font-semibold uppercase tracking-wide text-[#71717a]";
const rowLabel = "text-[12px] text-[#18181b]";
const control =
  "w-full rounded border border-[#e4e4e7] bg-white px-2 py-1.5 text-[13px] text-[#18181b] outline-none focus:border-[#6366f1] focus:ring-2 focus:ring-[#6366f1]/15";
const chip =
  "rounded-md border px-2.5 py-1.5 text-[12px] font-medium transition-colors";

export function ThemePanel({
  tokens,
  onChange,
  onClose,
}: {
  tokens: Tokens;
  onChange: (next: Tokens) => void;
  onClose: () => void;
}) {
  const lang = useLang();
  const patch = (part: Partial<Tokens>) => onChange({ ...tokens, ...part });
  const setColor = (key: keyof Tokens["colors"], value: string) =>
    patch({ colors: { ...tokens.colors, [key]: value } });

  const activePreset = PRESETS.find(
    (p) => JSON.stringify(p.tokens) === JSON.stringify(tokens),
  );

  return (
    <aside className="kiln-panel flex h-full w-full flex-col overflow-y-auto bg-white">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-[#ececee] bg-white/95 px-5 py-3.5 backdrop-blur">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#18181b]">{ui(lang, "themeTitle")}</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-2.5 py-1 text-[12px] font-medium text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#18181b]"
        >
          {ui(lang, "close")}
        </button>
      </header>

      {/* Preset'ler */}
      <div className={section}>
        <p className={legend}>{ui(lang, "themePreset")}</p>
        <div className="grid grid-cols-2 gap-2">
          {PRESETS.map((preset) => {
            const on = activePreset?.id === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange(preset.tokens)}
                className={`${chip} flex items-center gap-2 ${
                  on
                    ? "border-[#181818] bg-white"
                    : "border-[#d8dde2] bg-white hover:border-[#9aa3ad]"
                }`}
              >
                <span
                  className="h-4 w-4 shrink-0 rounded-full border border-black/10"
                  style={{
                    background: `linear-gradient(135deg, ${preset.tokens.colors.bg} 50%, ${preset.tokens.colors.primary} 50%)`,
                  }}
                />
                {ui(lang, PRESET_ANAHTAR[preset.id] ?? "themePreset")}
              </button>
            );
          })}
        </div>
      </div>

      {/* Renkler */}
      <div className={section}>
        <p className={legend}>{ui(lang, "themeColors")}</p>
        <div className="flex flex-col gap-2.5">
          {COLOR_FIELDS.map((field) => (
            <RenkSatiri
              key={field.key}
              etiket={ui(lang, field.k)}
              ipucu={ui(lang, field.ipucu)}
              uyari={ui(lang, "themeColorInvalid")}
              value={tokens.colors[field.key]}
              onChange={(v) => setColor(field.key, v)}
            />
          ))}
        </div>
      </div>

      {/* Fontlar */}
      <div className={section}>
        <p className={legend}>{ui(lang, "themeFont")}</p>
        <div className="flex flex-col gap-2.5">
          {(["heading", "body"] as const).map((slot) => (
            <label key={slot} className="flex flex-col gap-1">
              <span className={rowLabel}>
                {ui(lang, slot === "heading" ? "themeHeadingFont" : "themeBodyFont")}
              </span>
              <select
                className={control}
                value={tokens.font[slot]}
                onChange={(e) =>
                  patch({ font: { ...tokens.font, [slot]: e.currentTarget.value } })
                }
              >
                {!FONT_KEYS.includes(tokens.font[slot]) && (
                  <option value={tokens.font[slot]}>{ui(lang, "themeCustom")}</option>
                )}
                {FONT_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {FONT_CATALOG[key as keyof typeof FONT_CATALOG].label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </div>

      {/* Tipografi ölçeği */}
      <div className={section}>
        <p className={legend}>{ui(lang, "themeSize")}</p>
        <p className="-mt-2 mb-3 text-[11px] leading-snug text-[#8b949e]">
          {ui(lang, "themeScaleHint")}
        </p>
        <div className="flex flex-col gap-2.5">
          {SCALE_FIELDS.map((field) => (
            <div key={field.key} className="flex items-center gap-2">
              <span className={`${rowLabel} w-[62px] shrink-0`}>{ui(lang, field.k)}</span>
              {/* Ekran okuyucu kaydırıcının neyi değiştirdiğini ve değerini okusun. */}
              <input
                type="range"
                aria-label={`${ui(lang, "themeSize")}: ${ui(lang, field.k)}`}
                aria-valuetext={`${tokens.scale[field.key]}px`}
                min={field.min}
                max={field.max}
                value={tokens.scale[field.key]}
                onChange={(e) =>
                  patch({
                    scale: { ...tokens.scale, [field.key]: e.currentTarget.valueAsNumber },
                  })
                }
                className="min-w-0 flex-1 accent-[#181818]"
              />
              <span className="w-[42px] shrink-0 text-right font-mono text-[11px] text-[#71717a]">
                {tokens.scale[field.key]}px
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Köşe yuvarlaklığı */}
      <div className={section}>
        <p className={legend}>{ui(lang, "themeRadius")}</p>
        <div className="flex items-center gap-2">
          <input
            type="range"
            aria-label={ui(lang, "themeRadius")}
            aria-valuetext={`${tokens.radius}px`}
            min={0}
            max={24}
            value={tokens.radius}
            onChange={(e) => patch({ radius: e.currentTarget.valueAsNumber })}
            className="min-w-0 flex-1 accent-[#181818]"
          />
          <span className="w-[42px] shrink-0 text-right font-mono text-[11px] text-[#71717a]">
            {tokens.radius}px
          </span>
        </div>
      </div>

      {/* Yoğunluk */}
      <div className={section}>
        <p className={legend}>{ui(lang, "themeDensity")}</p>
        <div className="flex gap-2">
          {DENSITIES.map((d) => {
            const on = tokens.spacing === d.key;
            return (
              <button
                key={d.key}
                type="button"
                onClick={() => patch({ spacing: d.key })}
                className={`${chip} flex-1 ${
                  on
                    ? "border-[#181818] bg-[#181818] text-white"
                    : "border-[#d8dde2] bg-white text-[#18181b] hover:border-[#9aa3ad]"
                }`}
              >
                {ui(lang, d.k)}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}

/**
 * Tek renk satırı: renk seçici + hex kutusu.
 *
 * Hex kutusu yazılanı yerel taslakta tutar ve tokens'a yalnız geçerli
 * bir #rgb / #rrggbb olduğunda yazar. Önceden her tuş vuruşu doğrudan
 * kayda gidiyordu: "#ffffff"ten tek harf silmek bg'yi "#fffff" yapıyor,
 * tuval çöküyor ve bozuk değer 500 ms sonra diske yazılıyordu.
 * Geçersiz taslak kırmızı kenarla ve bir satırlık uyarıyla gösterilir;
 * kutudan çıkınca son geçerli değere döner.
 */
function RenkSatiri({
  etiket,
  ipucu,
  uyari,
  value,
  onChange,
}: {
  etiket: string;
  ipucu: string;
  uyari: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [taslak, setTaslak] = useState(value);
  // Preset ya da renk seçici değeri değiştirince taslak da izlesin.
  useEffect(() => setTaslak(value), [value]);
  const gecerli = gecerliRenk(taslak);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={etiket}
          value={seciciDegeri(value)}
          onChange={(e) => onChange(e.currentTarget.value)}
          className="h-7 w-9 shrink-0 cursor-pointer rounded border border-[#e4e4e7] bg-white p-0.5"
        />
        <div className="min-w-0 flex-1">
          <div className={rowLabel} title={ipucu}>
            {etiket}
          </div>
        </div>
        <input
          type="text"
          aria-label={`${etiket} hex`}
          aria-invalid={!gecerli}
          value={taslak}
          onChange={(e) => {
            const v = e.currentTarget.value.trim();
            setTaslak(v);
            if (gecerliRenk(v)) onChange(v);
          }}
          onBlur={() => setTaslak(value)}
          spellCheck={false}
          className={`w-[86px] shrink-0 rounded border bg-white px-1.5 py-1 font-mono text-[11px] text-[#18181b] outline-none ${
            gecerli ? "border-[#e4e4e7] focus:border-[#6366f1] focus:ring-2 focus:ring-[#6366f1]/15" : "border-[#c4314b]"
          }`}
        />
      </div>
      {!gecerli && (
        <p role="alert" className="text-right text-[11px] leading-snug text-[#c4314b]">
          {uyari}
        </p>
      )}
    </div>
  );
}

/** <input type="color"> yalnız #rrggbb okur; #rgb'yi açar, geçersizde siyah. */
function seciciDegeri(v: string): string {
  if (!gecerliRenk(v)) return "#000000";
  if (v.length === 4) return `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`.toLowerCase();
  return v.toLowerCase();
}

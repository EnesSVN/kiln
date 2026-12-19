import { useEffect, useState } from "react";
import { FONT_CATALOG, FONT_KEYS } from "@/lib/fonts";
import { ui, type UIKey } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { PRESETS } from "@/lib/presets";
import { validColor } from "@/lib/tokens-core.mjs";
import type { Density, Tokens } from "@/lib/types";

/**
 * Theme panel. All the tokens are managed from here.
 *
 * Since blocks get no free-form CSS, the user cannot "break" the site from
 * here — they can only play along the axes the system allows.
 */
// The labels hold i18n keys; the text is picked during render.
const COLOR_FIELDS: { key: keyof Tokens["colors"]; k: UIKey; hint: UIKey }[] = [
  { key: "bg", k: "themeColorBg", hint: "themeHintBg" },
  { key: "fg", k: "themeColorFg", hint: "themeHintFg" },
  { key: "muted", k: "themeColorMuted", hint: "themeHintMuted" },
  { key: "primary", k: "themeColorPrimary", hint: "themeHintPrimary" },
  { key: "primaryFg", k: "themeColorPrimaryFg", hint: "themeHintPrimaryFg" },
  { key: "border", k: "themeColorBorder", hint: "themeHintBorder" },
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

/** Preset id -> i18n key. */
const PRESET_KEY: Record<string, UIKey> = {
  plain: "presetPlain",
  warm: "presetWarm",
  dark: "presetDark",
  corporate: "presetCorporate",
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
                {ui(lang, PRESET_KEY[preset.id] ?? "themePreset")}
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
            <ColorRow
              key={field.key}
              label={ui(lang, field.k)}
              hint={ui(lang, field.hint)}
              warnings={ui(lang, "themeColorInvalid")}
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

      {/* Type scale */}
      <div className={section}>
        <p className={legend}>{ui(lang, "themeSize")}</p>
        <p className="-mt-2 mb-3 text-[11px] leading-snug text-[#8b949e]">
          {ui(lang, "themeScaleHint")}
        </p>
        <div className="flex flex-col gap-2.5">
          {SCALE_FIELDS.map((field) => (
            <div key={field.key} className="flex items-center gap-2">
              <span className={`${rowLabel} w-[62px] shrink-0`}>{ui(lang, field.k)}</span>
              {/* Let screen readers read what the slider changes and its value. */}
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

      {/* Corner rounding */}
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

      {/* Density */}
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
 * A single colour row: colour picker + hex box.
 *
 * The hex box keeps what is typed in a local draft and writes to tokens
 * only when it is a valid #rgb / #rrggbb. Every keystroke used to go
 * straight to the record: deleting one letter from "#ffffff" made bg
 * "#fffff", the canvas crashed and the broken value was written to disk
 * 500 ms later. An invalid draft shows with a red border and a one-line
 * warning; leaving the box returns to the last valid value.
 */
function ColorRow({
  label,
  hint,
  warnings,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  warnings: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  // When a preset or the colour picker changes the value, the draft follows.
  useEffect(() => setDraft(value), [value]);
  const valid = validColor(draft);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={label}
          value={selectorValue(value)}
          onChange={(e) => onChange(e.currentTarget.value)}
          className="h-7 w-9 shrink-0 cursor-pointer rounded border border-[#e4e4e7] bg-white p-0.5"
        />
        <div className="min-w-0 flex-1">
          <div className={rowLabel} title={hint}>
            {label}
          </div>
        </div>
        <input
          type="text"
          aria-label={`${label} hex`}
          aria-invalid={!valid}
          value={draft}
          onChange={(e) => {
            const v = e.currentTarget.value.trim();
            setDraft(v);
            if (validColor(v)) onChange(v);
          }}
          onBlur={() => setDraft(value)}
          spellCheck={false}
          className={`w-[86px] shrink-0 rounded border bg-white px-1.5 py-1 font-mono text-[11px] text-[#18181b] outline-none ${
            valid ? "border-[#e4e4e7] focus:border-[#6366f1] focus:ring-2 focus:ring-[#6366f1]/15" : "border-[#c4314b]"
          }`}
        />
      </div>
      {!valid && (
        <p role="alert" className="text-right text-[11px] leading-snug text-[#c4314b]">
          {warnings}
        </p>
      )}
    </div>
  );
}

/** <input type="color"> only reads #rrggbb; expands #rgb, black when invalid. */
function selectorValue(v: string): string {
  if (!validColor(v)) return "#000000";
  if (v.length === 4) return `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`.toLowerCase();
  return v.toLowerCase();
}

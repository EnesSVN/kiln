import { FieldLabel, type CustomFieldRender } from "@puckeditor/core";
import { useState } from "react";
import { fieldText, type FieldKey } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { useThemeTokens } from "@/lib/theme-store";
import type { Appearance } from "@/lib/types";

/**
 * Every block's "Appearance" group: background, alignment, corners, text
 * size and content width.
 *
 * Each row offers a few presets and a "Custom" option. A preset gives a
 * consistent result in one click; Custom opens a free value (a colour
 * picker or a number). A row with nothing picked comes from the theme and
 * is not written to the saved data. How the values reach the page:
 * lib/appearance.ts.
 */

type Value = Appearance | undefined;

const chip = "rounded-md border px-2 py-1 text-[12px] font-medium transition-colors";
const chipOn = "border-[#181818] bg-[#181818] text-white";
const chipOff = "border-[#d8dde2] bg-white text-[#181818] hover:border-[#9aa3ad]";
const numberBox =
  "w-20 rounded border border-[#c3c8ce] bg-white px-2 py-1 text-[13px] text-[#181818] outline-none focus:border-[#1d1d1d]";

/** Drops empty keys; undefined when nothing is left (nothing is saved). */
function compact(a: Appearance): Value {
  const out = Object.fromEntries(
    Object.entries(a).filter(([, v]) => v !== undefined && v !== "" && v !== null),
  ) as Appearance;
  return Object.keys(out).length ? out : undefined;
}

type Option<T> = { textKey: FieldKey; value: T | undefined };

function Row<T extends string | number>({
  heading,
  options,
  value,
  onPick,
  custom,
  readOnly,
}: {
  heading: FieldKey;
  options: Option<T>[];
  value: T | undefined;
  onPick: (v: T | undefined) => void;
  /** Editor for a custom value; without it the row has no Custom option. */
  custom?: { isOpen: boolean; onOpen: () => void; editor: React.ReactNode };
  readOnly?: boolean;
}) {
  const lang = useLang();
  const presetPicked = options.some((o) => o.value === value);
  const customOn = Boolean(custom && (custom.isOpen || (!presetPicked && value !== undefined)));
  return (
    <div className="mb-3">
      <div className="mb-1 text-[12px] font-medium text-[#5a6470]">{fieldText(lang, heading)}</div>
      <div className="flex flex-wrap gap-1">
        {options.map((o) => {
          const on = !customOn && o.value === value;
          return (
            <button
              key={o.textKey}
              type="button"
              aria-label={`${fieldText(lang, heading)}: ${fieldText(lang, o.textKey)}`}
              disabled={readOnly}
              aria-pressed={on}
              onClick={() => onPick(o.value)}
              className={`${chip} ${on ? chipOn : chipOff}`}
            >
              {fieldText(lang, o.textKey)}
            </button>
          );
        })}
        {custom ? (
          <button
            type="button"
            aria-label={`${fieldText(lang, heading)}: ${fieldText(lang, "appearanceCustom")}`}
            disabled={readOnly}
            aria-pressed={customOn}
            onClick={custom.onOpen}
            className={`${chip} ${customOn ? chipOn : chipOff}`}
          >
            {fieldText(lang, "appearanceCustom")}
          </button>
        ) : null}
      </div>
      {custom && customOn ? <div className="mt-2 flex items-center gap-2">{custom.editor}</div> : null}
    </div>
  );
}

function NumberInput({
  value,
  min,
  max,
  unit,
  onChange,
  readOnly,
}: {
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (n: number) => void;
  readOnly?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const n = Number(draft);
    if (draft !== "" && Number.isFinite(n)) {
      const clamped = Math.min(max, Math.max(min, Math.round(n)));
      if (clamped !== value) onChange(clamped);
    }
    setDraft(null);
  };
  return (
    <>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        disabled={readOnly}
        onChange={(e) => onChange(Number(e.currentTarget.value))}
        className="flex-1"
      />
      <input
        type="number"
        min={min}
        max={max}
        value={draft ?? value}
        disabled={readOnly}
        onChange={(e) => {
          // While typing, "1" on the way to "150" is below the minimum. Keep
          // what was typed and only pass on values that are already in range;
          // the rest is clamped when the box loses focus or Enter is pressed.
          const text = e.currentTarget.value;
          setDraft(text);
          const n = Number(text);
          if (text !== "" && Number.isFinite(n) && n >= min && n <= max) onChange(n);
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
        }}
        className={numberBox}
      />
      <span className="text-[12px] text-[#5a6470]">{unit}</span>
    </>
  );
}

const BACKGROUNDS: Option<string>[] = [
  { textKey: "appearanceTheme", value: undefined },
  { textKey: "appearanceSurface", value: "surface" },
  { textKey: "appearanceAccent", value: "accent" },
  { textKey: "appearanceInverted", value: "inverted" },
];
const ALIGNMENTS: Option<"center" | "right">[] = [
  { textKey: "appearanceLeft", value: undefined },
  { textKey: "appearanceCenter", value: "center" },
  { textKey: "appearanceRight", value: "right" },
];
const RADII: Option<number>[] = [
  { textKey: "appearanceTheme", value: undefined },
  { textKey: "appearanceRadiusNone", value: 0 },
  { textKey: "appearanceRadiusSmall", value: 6 },
  { textKey: "appearanceRadiusLarge", value: 24 },
];
const TEXT_SCALES: Option<number>[] = [
  { textKey: "appearanceSmall", value: 85 },
  { textKey: "appearanceTheme", value: undefined },
  { textKey: "appearanceLarge", value: 115 },
  { textKey: "appearanceHuge", value: 135 },
];
const WIDTHS: Option<number>[] = [
  { textKey: "appearanceTheme", value: undefined },
  { textKey: "appearanceNarrow", value: 760 },
  { textKey: "appearanceWide", value: 1440 },
  { textKey: "appearanceFull", value: 0 },
];

export const AppearanceField: CustomFieldRender<Value> = ({ field, value, onChange, readOnly }) => {
  const lang = useLang();
  const tokens = useThemeTokens();
  const a: Appearance = value && typeof value === "object" ? value : {};
  const [customOpen, setCustomOpen] = useState<Partial<Record<keyof Appearance, boolean>>>({});
  const pick = (k: keyof Appearance, v: unknown) => {
    setCustomOpen((o) => ({ ...o, [k]: false }));
    onChange(compact({ ...a, [k]: v }));
  };
  const setCustom = (k: keyof Appearance, v: unknown) => onChange(compact({ ...a, [k]: v }));
  const openCustom = (k: keyof Appearance, initial: unknown) => {
    setCustomOpen((o) => ({ ...o, [k]: true }));
    if (a[k] === undefined) setCustom(k, initial);
  };

  const bgHex = typeof a.background === "string" && a.background.startsWith("#") ? a.background : undefined;

  return (
    <FieldLabel label={field.label ?? "Appearance"}>
      <Row
        heading="appearanceBackground"
        options={BACKGROUNDS}
        value={a.background}
        onPick={(v) => pick("background", v)}
        readOnly={readOnly}
        custom={{
          isOpen: !!customOpen.background,
          onOpen: () => openCustom("background", bgHex ?? tokens?.colors.primary ?? "#1f2937"),
          editor: (
            <label className="flex items-center gap-2 text-[12px] text-[#5a6470]">
              <input
                type="color"
                value={bgHex ?? "#1f2937"}
                disabled={readOnly}
                onChange={(e) => setCustom("background", e.currentTarget.value)}
                className="h-8 w-10 cursor-pointer rounded border border-[#c3c8ce]"
              />
              {fieldText(lang, "appearanceColor")}
            </label>
          ),
        }}
      />
      <Row
        heading="appearanceAlign"
        options={ALIGNMENTS}
        value={a.align === "left" ? undefined : a.align}
        onPick={(v) => pick("align", v)}
        readOnly={readOnly}
      />
      <Row
        heading="appearanceRadius"
        options={RADII}
        value={a.radius}
        onPick={(v) => pick("radius", v)}
        readOnly={readOnly}
        custom={{
          isOpen: !!customOpen.radius,
          onOpen: () => openCustom("radius", tokens?.radius ?? 8),
          editor: (
            <NumberInput
              value={a.radius ?? tokens?.radius ?? 8}
              min={0}
              max={64}
              unit="px"
              onChange={(n) => setCustom("radius", n)}
              readOnly={readOnly}
            />
          ),
        }}
      />
      <Row
        heading="appearanceTextSize"
        options={TEXT_SCALES}
        value={a.textScale === 100 ? undefined : a.textScale}
        onPick={(v) => pick("textScale", v)}
        readOnly={readOnly}
        custom={{
          isOpen: !!customOpen.textScale,
          onOpen: () => openCustom("textScale", 110),
          editor: (
            <NumberInput
              value={a.textScale ?? 100}
              min={50}
              max={200}
              unit="%"
              onChange={(n) => setCustom("textScale", n)}
              readOnly={readOnly}
            />
          ),
        }}
      />
      <Row
        heading="appearanceWidth"
        options={WIDTHS}
        value={a.width}
        onPick={(v) => pick("width", v)}
        readOnly={readOnly}
        custom={{
          isOpen: !!customOpen.width,
          onOpen: () => openCustom("width", 1000),
          editor: (
            <NumberInput
              value={a.width || 1200}
              min={320}
              max={2400}
              unit="px"
              onChange={(n) => setCustom("width", n)}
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
            setCustomOpen({});
            onChange(undefined);
          }}
          className="text-[12px] text-[#5a6470] underline hover:text-[#181818]"
        >
          {fieldText(lang, "appearanceReset")}
        </button>
      ) : null}
    </FieldLabel>
  );
};

import { fieldText } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { FieldLabel, type CustomFieldRender } from "@puckeditor/core";
import { SPACE_STEPS } from "@/lib/schema";
import { useThemeTokens } from "@/lib/theme-store";
import { DENSITY, densityOf } from "@/lib/tokens-core.mjs";
import type { Responsive } from "@/lib/types";

/**
 * Three select boxes for base / md / lg.
 *
 * There is NO free number input. The user can only pick steps of the
 * scale, because a value off the scale produces a class Tailwind does not
 * compile (see lib/responsive.ts and the safelist in globals.css).
 * The "the user cannot break the site" guarantee holds here too.
 */
const BREAKPOINTS = [
  { key: "base" as const, textKey: "bpMobile" as const, hint: "0px+" },
  { key: "md" as const, textKey: "bpTablet" as const, hint: "768px+" },
  { key: "lg" as const, textKey: "bpDesktop" as const, hint: "1024px+" },
];

/** undefined = temadan devral. */
type Value = Responsive<number> | undefined;

function toObject(v: Value | undefined): { base: number; md?: number; lg?: number } {
  if (v === undefined || v === null) return { base: 0 };
  if (typeof v === "number") return { base: v };
  return v;
}

/** The nearest step on the scale (classes are compiled only for the steps). */
function nearest(n: number): number {
  return SPACE_STEPS.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));
}

/**
 * The starting value when switching to "Custom": the spacing the theme
 * gives at that moment, rounded to the scale. It used to start at 0; the
 * content suddenly stuck to the edge.
 */
export function startFromTheme(
  spacing: unknown,
  kind: "section" | "band",
): { base: number; md?: number; lg?: number } {
  const d = (densityOf(spacing) ?? DENSITY.normal)[kind] as { base: number; md?: number; lg?: number };
  return {
    base: nearest(d.base),
    ...(d.md !== undefined ? { md: nearest(d.md) } : {}),
    ...(d.lg !== undefined ? { lg: nearest(d.lg) } : {}),
  };
}

/** If md and lg are empty, write a plain number — so the JSON does not bloat for nothing. */
function normalize(o: { base: number; md?: number; lg?: number }): Value {
  if (o.md === undefined && o.lg === undefined) return o.base;
  return {
    base: o.base,
    ...(o.md !== undefined ? { md: o.md } : {}),
    ...(o.lg !== undefined ? { lg: o.lg } : {}),
  };
}

const modeChip =
  "flex-1 rounded-md border px-2 py-1.5 text-[12px] font-medium transition-colors";

const selectClass =
  "w-full rounded border border-[#c3c8ce] bg-white px-2 py-1.5 text-[13px] text-[#181818] outline-none focus:border-[#1d1d1d]";

/** Section spacing (most blocks) or thin strip spacing (menu, announcement, logo). */
function spacingField(kind: "section" | "band"): CustomFieldRender<Value> {
  return function SpacingField(props) {
    return <Field {...props} kind={kind} />;
  };
}

const Field = ({
  field,
  value,
  onChange,
  readOnly,
  kind,
}: Parameters<CustomFieldRender<Value>>[0] & { kind: "section" | "band" }) => {
  const lang = useLang();
  const tokens = useThemeTokens();
  const inherited = value === undefined || value === null;
  const current = toObject(value);

  const set = (key: "base" | "md" | "lg", raw: string) => {
    const next = { ...current };
    if (raw === "") {
      // base zorunlu, sadece md/lg temizlenebilir.
      if (key !== "base") delete next[key];
    } else {
      next[key] = Number(raw);
    }
    onChange(normalize(next));
  };

  return (
    <FieldLabel label={field.label ?? "Padding"}>
      <div className="mb-2 flex gap-2">
        <button
          type="button"
          disabled={readOnly}
          onClick={() => onChange(undefined)}
          className={`${modeChip} ${
            inherited
              ? "border-[#181818] bg-[#181818] text-white"
              : "border-[#d8dde2] bg-white text-[#181818] hover:border-[#9aa3ad]"
          }`}
        >
          {fieldText(lang, "padInherit")}
        </button>
        <button
          type="button"
          disabled={readOnly}
          onClick={() =>
            onChange(normalize(inherited ? startFromTheme(tokens?.spacing, kind) : current))
          }
          className={`${modeChip} ${
            inherited
              ? "border-[#d8dde2] bg-white text-[#181818] hover:border-[#9aa3ad]"
              : "border-[#181818] bg-[#181818] text-white"
          }`}
        >
          {fieldText(lang, "padCustom")}
        </button>
      </div>

      {inherited ? (
        <p className="text-[11px] leading-snug text-[#8b949e]">
          {fieldText(lang, "padHint")}
        </p>
      ) : (
      <div className="flex gap-2">
        {BREAKPOINTS.map((bp) => (
          <label key={bp.key} className="flex flex-1 flex-col gap-1">
            <span className="text-[11px] font-medium text-[#5a5a5a]" title={bp.hint}>
              {fieldText(lang, bp.textKey)}
            </span>
            <select
              className={selectClass}
              disabled={readOnly}
              value={current[bp.key] ?? ""}
              onChange={(e) => set(bp.key, e.currentTarget.value)}
            >
              {bp.key !== "base" && <option value="">—</option>}
              {SPACE_STEPS.map((step) => (
                <option key={step} value={step}>
                  {step}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      )}
    </FieldLabel>
  );
};

export const ResponsiveNumberField = spacingField("section");
export const ResponsiveBandField = spacingField("band");

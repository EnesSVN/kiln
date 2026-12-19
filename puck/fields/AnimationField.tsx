import { fieldText, type FieldKey } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { FieldLabel, type CustomFieldRender } from "@puckeditor/core";
import type { Animation, AnimationType } from "@/lib/types";

/** Animation settings: type, duration, delay, trigger, once, splitBy, stagger. */
export const DEFAULT_ANIMATION: Animation = {
  type: "none",
  duration: 500,
  delay: 0,
  trigger: "scroll",
  once: true,
  splitBy: "none",
  stagger: 40,
};

// The options hold translation KEYS; the text is picked during render.
const TYPES: { value: AnimationType; k: FieldKey }[] = [
  { value: "none", k: "animNone" },
  { value: "fade", k: "animFade" },
  { value: "slide-up", k: "animSlideUp" },
  { value: "slide-left", k: "animSlideLeft" },
  { value: "scale", k: "animScale" },
  { value: "blur", k: "animBlur" },
];

const TRIGGERS: { value: Animation["trigger"]; k: FieldKey }[] = [
  { value: "scroll", k: "animOnScroll" },
  { value: "load", k: "animOnLoad" },
];

const SPLITS: { value: Animation["splitBy"]; k: FieldKey }[] = [
  { value: "none", k: "animSplitNone" },
  { value: "word", k: "animSplitWord" },
  { value: "char", k: "animSplitChar" },
];

const controlClass =
  "w-full rounded border border-[#c3c8ce] bg-white px-2 py-1.5 text-[13px] text-[#181818] outline-none focus:border-[#1d1d1d]";
const smallLabel = "text-[11px] font-medium text-[#5a5a5a]";

// The block prop is `animation?`, so Puck may pass undefined here too; we
// fill it with DEFAULT_ANIMATION.
export const AnimationField: CustomFieldRender<Animation | undefined> = ({
  field,
  value,
  onChange,
  readOnly,
}) => {
  const lang = useLang();
  const anim: Animation = { ...DEFAULT_ANIMATION, ...(value ?? {}) };
  const patch = (p: Partial<Animation>) => onChange({ ...anim, ...p });

  // Going outside 0-2000 does not pass the schema; we clamp on input.
  const clamp = (n: number) => Math.min(2000, Math.max(0, Number.isFinite(n) ? n : 0));

  return (
    <FieldLabel label={field.label ?? fieldText(lang, "animType")}>
      <div className="flex flex-col gap-2">
        <label className="flex flex-col gap-1">
          <span className={smallLabel}>{fieldText(lang, "animType")}</span>
          <select
            className={controlClass}
            disabled={readOnly}
            value={anim.type}
            onChange={(e) => patch({ type: e.currentTarget.value as AnimationType })}
          >
            {TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {fieldText(lang, t.k)}
              </option>
            ))}
          </select>
        </label>

        {anim.type !== "none" && (
          <>
            <div className="flex gap-2">
              <label className="flex flex-1 flex-col gap-1">
                <span className={smallLabel}>{fieldText(lang, "animDuration")}</span>
                <input
                  className={controlClass}
                  type="number"
                  min={0}
                  max={2000}
                  step={50}
                  disabled={readOnly}
                  value={anim.duration}
                  onChange={(e) => patch({ duration: clamp(e.currentTarget.valueAsNumber) })}
                />
              </label>
              <label className="flex flex-1 flex-col gap-1">
                <span className={smallLabel}>{fieldText(lang, "animDelay")}</span>
                <input
                  className={controlClass}
                  type="number"
                  min={0}
                  max={2000}
                  step={50}
                  disabled={readOnly}
                  value={anim.delay}
                  onChange={(e) => patch({ delay: clamp(e.currentTarget.valueAsNumber) })}
                />
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className={smallLabel}>{fieldText(lang, "animTrigger")}</span>
              <select
                className={controlClass}
                disabled={readOnly}
                value={anim.trigger}
                onChange={(e) =>
                  patch({ trigger: e.currentTarget.value as Animation["trigger"] })
                }
              >
                {TRIGGERS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {fieldText(lang, t.k)}
                  </option>
                ))}
              </select>
            </label>

            {/* "Once" only makes sense on scroll: on page load the animation plays once anyway. */}
            {anim.trigger === "scroll" && (
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  disabled={readOnly}
                  checked={anim.once}
                  onChange={(e) => patch({ once: e.currentTarget.checked })}
                />
                <span className="text-[13px] text-[#181818]">{fieldText(lang, "animOnce")}</span>
              </label>
            )}

            <label className="flex flex-col gap-1">
              <span className={smallLabel}>{fieldText(lang, "animSplit")}</span>
              <select
                className={controlClass}
                disabled={readOnly}
                value={anim.splitBy}
                onChange={(e) =>
                  patch({ splitBy: e.currentTarget.value as Animation["splitBy"] })
                }
              >
                {SPLITS.map((sp) => (
                  <option key={sp.value} value={sp.value}>
                    {fieldText(lang, sp.k)}
                  </option>
                ))}
              </select>
            </label>

            {/*
              Always visible: list blocks like cards, FAQ and pricing open their items
              one after another with this interval; the setting used to appear only
              when text splitting was on, so it could not be found on list blocks at
              all.
              */}
            <label className="flex flex-col gap-1">
              <span className={smallLabel}>{fieldText(lang, "animStagger")}</span>
              <input
                className={controlClass}
                type="number"
                min={0}
                max={200}
                step={10}
                disabled={readOnly}
                value={anim.stagger}
                onChange={(e) =>
                  patch({
                    stagger: Math.min(
                      200,
                      Math.max(
                        0,
                        Number.isFinite(e.currentTarget.valueAsNumber)
                          ? e.currentTarget.valueAsNumber
                          : 0,
                      ),
                    ),
                  })
                }
              />
            </label>
          </>
        )}
      </div>
    </FieldLabel>
  );
};

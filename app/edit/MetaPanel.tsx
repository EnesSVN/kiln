import { useState } from "react";
import { langName } from "@/blocks/LanguageSwitch/LanguageSwitch";
import { LANG_CODE, secondLang } from "@/lib/pages-core.mjs";
import { siteUrl } from "@/lib/site-url.mjs";
import type { Meta } from "@/lib/types";
import { type Lang, ui } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";

/**
 * Meta panel — the fields that directly decide the SEO output.
 *
 * These used to change only by editing the JSON by hand, and the title and
 * description are the only things shown in a search result. The counters
 * show the lengths Google cuts in practice (60 / 160) — going over the
 * limit is not blocked, only warned about.
 */
const LIMIT = { title: 60, description: 160 };

/** Second-language list. Code "de", name in that language itself ("Deutsch"). */
const LANGS = ["en", "tr", "de", "fr", "es", "it", "nl", "pt", "ru", "ar", "ja", "zh"];

const baseLang = (code: string) => code.trim().toLowerCase().split("-")[0];

const section = "border-b border-[#ececee] px-5 py-5";
const legend = "mb-3 text-[11px] font-semibold uppercase tracking-wide text-[#71717a]";
const rowLabel = "text-[12px] text-[#18181b]";
const control =
  "w-full rounded border border-[#e4e4e7] bg-white px-2 py-1.5 text-[13px] text-[#18181b] outline-none focus:border-[#6366f1] focus:ring-2 focus:ring-[#6366f1]/15";

function Counter({ value, limit, lang }: { value: string; limit: number; lang: Lang }) {
  const n = value.length;
  const exceeded = n > limit;
  return (
    <span className={`text-[11px] ${exceeded ? "font-semibold text-[#a12a2a]" : "text-[#8b949e]"}`}>
      {n}/{limit}
      {exceeded ? ` — ${ui(lang, "metaTooLong")}` : ""}
    </span>
  );
}

export function MetaPanel({
  meta,
  onChange,
  secondLangPageCount = 0,
  onAltLangAdd,
  onAltLangRemove,
  onClose,
}: {
  meta: Meta;
  onChange: (next: Meta) => void;
  /** The number of pages in the second language — mentioned in the removal confirmation. */
  secondLangPageCount?: number;
  /** Turns on the second language; separate from the meta patch because the pages change too. */
  onAltLangAdd?: (code: string) => void;
  onAltLangRemove?: () => void;
  onClose: () => void;
}) {
  const lang = useLang();
  const patch = (part: Partial<Meta>) => onChange({ ...meta, ...part });
  const second = secondLang(meta);

  /*
    If the site's language became the same as the second language while
    typing, the second language's pages would belong to no language (their
    addresses are "en/..." but "en" is no longer the second language) and
    the record would be unreadable on the next open. The clashing value
    stays in the box but is not written to the site; a change from outside
    refreshes the box (the same pattern as the geo boxes).
  */
  const [langInput, setLangText] = useState(meta.lang);
  const [seenLang, setSeenLang] = useState(meta.lang);
  if (meta.lang !== seenLang) {
    setSeenLang(meta.lang);
    setLangText(meta.lang);
  }
  const langConflicts = Boolean(second) && baseLang(langInput) === second;
  const onLangInput = (value: string) => {
    setLangText(value);
    if (second && baseLang(value) === second) return;
    setSeenLang(value);
    patch({ lang: value });
  };
  const business = meta.business ?? { name: "" };
  /**
   * Coordinates are kept as text: if we turned "41." into a number while
   * the user typed and wrote it back, the cursor would jump. It turns into
   * numbers only when both are valid; if one is empty/invalid, geo is
   * removed entirely.
   */
  const buildGeoInput = (g: Meta["business"]) => ({
    lat: g?.geo ? String(g.geo[0]) : "",
    lng: g?.geo ? String(g.geo[1]) : "",
  });
  const [geoInput, setGeoText] = useState(() => buildGeoInput(meta.business));

  /**
   * When the coordinates change from outside, refresh the text boxes too.
   *
   * This is the only local copy: if we turned "41." into a number while the
   * user typed and wrote it back, the cursor would jump. But the copy was
   * set up only once — after a reset or a switch to another site, the boxes
   * kept the old coordinates. Fixing it during render is the pattern React
   * recommends.
   */
  const incomingGeo = meta.business?.geo;
  const [seenGeo, setSeenGeo] = useState(incomingGeo);
  if (incomingGeo !== seenGeo) {
    setSeenGeo(incomingGeo);
    setGeoText(buildGeoInput(meta.business));
  }

  const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));
  const validLat = (n: number | null) => n !== null && Number.isFinite(n) && Math.abs(n) <= 90;
  const validLng = (n: number | null) => n !== null && Number.isFinite(n) && Math.abs(n) <= 180;

  const isEmpty = geoInput.lat.trim() === "" && geoInput.lng.trim() === "";
  const geoInvalid =
    !isEmpty && !(validLat(num(geoInput.lat)) && validLng(num(geoInput.lng)));

  const onGeoInput = (axis: "lat" | "lng", value: string) => {
    const nextValue = { ...geoInput, [axis]: value };
    setGeoText(nextValue);
    const la = num(nextValue.lat);
    const lo = num(nextValue.lng);
    const valid = validLat(la) && validLng(lo);
    patchBusiness({ geo: valid ? [la as number, lo as number] : undefined });
  };

  /*
    The other fields are kept even while the name is empty. The whole
    record used to be deleted once the name was emptied: a user deleting
    the name to fix it lost the phone, address and coordinates for good,
    and a phone typed while the name was empty was swallowed. Not rendering
    JSON-LD without a name is now the downloaded project's job
    (localBusinessJsonLd); here the record is removed only when everything
    is empty.
  */
  const patchBusiness = (part: Partial<NonNullable<Meta["business"]>>) => {
    const next = { ...business, ...part };
    const filled = [next.name, next.phone, next.address].some((v) => v?.trim()) || Boolean(next.geo);
    patch({ business: filled ? next : undefined });
  };
  const unnamedBusiness =
    !business.name.trim() && ([business.phone, business.address].some((v) => v?.trim()) || Boolean(business.geo));

  return (
    <aside className="kiln-panel flex h-full w-full flex-col overflow-y-auto bg-white">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-[#ececee] bg-white/95 px-5 py-3.5 backdrop-blur">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#18181b]">{ui(lang, "metaTitle")}</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-2.5 py-1 text-[12px] font-medium text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#18181b]"
        >
          {ui(lang, "close")}
        </button>
      </header>

      <div className={section}>
        <p className={legend}>{ui(lang, "metaSerpTitle")}</p>
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="flex items-center justify-between">
              <span className={rowLabel}>{ui(lang, "metaPageTitle")}</span>
              <Counter value={meta.title} limit={LIMIT.title} lang={lang} />
            </span>
            {/*
              maxLength is REQUIRED, the counter is not enough.

              The counter only warned; a title over 60 was written to storage, on the
              next open the schema (meta.title ≤ 60) rejected the site and the user
              lost their whole page. The limit is now at the input. The schema no
              longer rejects either, it trims (lib/schema.ts · limitedText); the
              limit at the input lets the user see what would be cut.
            */}
            <input
              className={control}
              maxLength={LIMIT.title}
              value={meta.title}
              onChange={(e) => patch({ title: e.currentTarget.value })}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="flex items-center justify-between">
              <span className={rowLabel}>{ui(lang, "metaDescription")}</span>
              <Counter value={meta.description} limit={LIMIT.description} lang={lang} />
            </span>
            <textarea
              className={`${control} min-h-[80px]`}
              maxLength={LIMIT.description}
              value={meta.description}
              onChange={(e) => patch({ description: e.currentTarget.value })}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className={rowLabel}>{ui(lang, "metaLang")}</span>
            <input
              className={control}
              value={langInput}
              spellCheck={false}
              aria-invalid={langConflicts || undefined}
              onChange={(e) => onLangInput(e.currentTarget.value)}
            />
            {langConflicts ? (
              <span className="text-[11px] leading-snug text-[#a12a2a]">{ui(lang, "metaLangSameAsAlt")}</span>
            ) : null}
          </label>

          {/*
            The second language. Picking one adds pages, removing it deletes pages;
            so it is not a plain meta field but the editor's page operations.
            Changing the language: remove it and add the new one (addresses change).
          */}
          {onAltLangAdd && onAltLangRemove ? (
            <div className="flex flex-col gap-1">
              <span className={rowLabel} id="ikinci-dil-etiketi">
                {ui(lang, "metaAltLang")}
              </span>
              {second ? (
                <>
                  <span className="text-[13px] text-[#18181b]">
                    {langName(second)} <span className="text-[#8b949e]">({second})</span>
                  </span>
                  <span className="text-[11px] leading-snug text-[#8b949e]">
                    {ui(lang, "metaAltLangOn", { name: langName(second), code: second })}
                  </span>
                  <button
                    type="button"
                    className="self-start rounded px-2 py-1 text-[12px] text-[#a12a2a] hover:bg-[#fbeaea]"
                    onClick={() => {
                      const question = ui(lang, "metaAltLangRemoveConfirm", {
                        name: langName(second),
                        count: secondLangPageCount,
                      });
                      if (window.confirm(question)) onAltLangRemove();
                    }}
                  >
                    {ui(lang, "metaAltLangRemove", { name: langName(second) })}
                  </button>
                </>
              ) : (
                <>
                  <select
                    className={control}
                    aria-labelledby="ikinci-dil-etiketi"
                    value=""
                    onChange={(e) => {
                      const code = e.currentTarget.value;
                      if (LANG_CODE.test(code)) onAltLangAdd(code);
                    }}
                  >
                    <option value="">{ui(lang, "metaAltLangNone")}</option>
                    {LANGS.filter((k) => k !== baseLang(meta.lang)).map((k) => (
                      <option key={k} value={k}>
                        {langName(k)} ({k})
                      </option>
                    ))}
                  </select>
                  <span className="text-[11px] leading-snug text-[#8b949e]">
                    {ui(lang, "metaAltLangHint")}
                  </span>
                </>
              )}
            </div>
          ) : null}

          {/*
            The publish address. Without it the downloaded project came out with
            example.com and the README only described .env.local, which git does
            not track; for a user publishing from Vercel, the sitemap and share
            cards quietly showed the wrong address.
          */}
          <label className="flex flex-col gap-1">
            <span className={rowLabel}>{ui(lang, "metaUrl")}</span>
            <input
              className={control}
              value={meta.url ?? ""}
              placeholder="https://..."
              spellCheck={false}
              inputMode="url"
              aria-invalid={Boolean(meta.url?.trim()) && !siteUrl(meta.url)}
              onChange={(e) => patch({ url: e.currentTarget.value || undefined })}
            />
            <span
              className={`text-[11px] leading-snug ${
                meta.url?.trim() && !siteUrl(meta.url) ? "font-semibold text-[#a12a2a]" : "text-[#8b949e]"
              }`}
            >
              {meta.url?.trim() && !siteUrl(meta.url) ? ui(lang, "metaUrlInvalid") : ui(lang, "metaUrlHint")}
            </span>
          </label>

          <label className="flex flex-col gap-1">
            <span className={rowLabel}>{ui(lang, "metaOg")}</span>
            <input
              className={control}
              value={meta.ogImage ?? ""}
              placeholder="https://..."
              spellCheck={false}
              onChange={(e) => patch({ ogImage: e.currentTarget.value || undefined })}
            />
          </label>
        </div>
      </div>

      <div className={section}>
        <p className={legend}>{ui(lang, "metaBusiness")}</p>
        <p className="-mt-2 mb-3 text-[11px] leading-snug text-[#8b949e]">
          {ui(lang, "metaBusinessHint")}
        </p>
        <div className="flex flex-col gap-3">
          {(
            [
              ["name", "metaName"],
              ["phone", "metaPhone"],
              ["address", "metaAddress"],
            ] as const
          ).map(([fieldName, key]) => (
            <label key={fieldName} className="flex flex-col gap-1">
              <span className={rowLabel}>{ui(lang, key)}</span>
              <input
                className={control}
                value={business[fieldName] ?? ""}
                aria-invalid={fieldName === "name" && unnamedBusiness ? true : undefined}
                onChange={(e) => patchBusiness({ [fieldName]: e.currentTarget.value })}
              />
              {fieldName === "name" && unnamedBusiness ? (
                <span className="text-[11px] font-semibold leading-snug text-[#a12a2a]">
                  {ui(lang, "metaBusinessNoName")}
                </span>
              ) : null}
            </label>
          ))}

          {/*
            Coordinates. A geo value inherited from the demo site never showed in
            the panel, so a user could publish a Kadıköy address with Zeytinburnu
            coordinates. If both are empty, no geo is written into the JSON-LD.
          */}
          <div className="flex flex-col gap-1">
            <span className={rowLabel}>{ui(lang, "metaGeo")}</span>
            <div className="flex gap-2">
              {(["lat", "lng"] as const).map((axis) => (
                <label key={axis} className="flex flex-1 flex-col gap-1">
                  <span className="text-[10px] text-[#8b949e]">
                    {ui(lang, axis === "lat" ? "metaLat" : "metaLng")}
                  </span>
                  <input
                    className={control}
                    inputMode="decimal"
                    value={geoInput[axis]}
                    placeholder={axis === "lat" ? "41.0082" : "28.9784"}
                    onChange={(e) => onGeoInput(axis, e.currentTarget.value)}
                  />
                </label>
              ))}
            </div>
            <p className="text-[11px] leading-snug text-[#8b949e]">
              {geoInvalid ? ui(lang, "metaGeoInvalid") : ui(lang, "metaGeoHint")}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}

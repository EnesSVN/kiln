import { useRef, useState } from "react";
import { ENTRY_SLUG_PATTERN, asChoice, collectionName, convertValue, entryPagesIssue, entrySlug, emptyValue, isFilled, FIELD_TYPES, COLLECTION_LIMIT } from "@/lib/collections-core.mjs";
import { type Lang, type UIKey, ui } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import type { Collection, CollectionEntry, CollectionField, CollectionFieldType, Image } from "@/lib/types";
import { ImagePicker } from "@/puck/fields/ImageField";

/**
 * Collections panel — the site's typed content lists.
 *
 * A collection has a name, a field list and its entries. Here the fields
 * are defined and the entries filled in; a Collection block on a page shows
 * them. In the downloaded project each entry is a file of its own
 * (lib/collections-core.mjs).
 *
 * Every change goes to the site at once (handleCollections); the panel
 * keeps only which collection and which entry are open.
 */

const section = "border-b border-[#ececee] px-5 py-5";
const legend = "mb-3 text-[11px] font-semibold uppercase tracking-wide text-[#71717a]";
const controlBase =
  "rounded border border-[#e4e4e7] bg-white px-2 py-1.5 text-[13px] text-[#18181b] outline-none focus:border-[#6366f1] focus:ring-2 focus:ring-[#6366f1]/15";
const control = `w-full ${controlBase}`;
const rowLabel = "text-[12px] text-[#18181b]";
const button =
  "rounded-lg border border-[#e4e4e7] bg-white px-3 py-1.5 text-[12px] font-medium text-[#18181b] hover:bg-[#f4f4f5] disabled:opacity-50";
const quiet = "rounded-lg px-2 py-1 text-[12px] font-medium text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#18181b]";
const danger = "rounded-lg px-2 py-1 text-[12px] font-medium text-[#a12a2a] hover:bg-[#fdecec]";

const TYPE_KEYS: Record<CollectionFieldType, UIKey> = {
  text: "colTypeText",
  textarea: "colTypeTextarea",
  number: "colTypeNumber",
  date: "colTypeDate",
  image: "colTypeImage",
  link: "colTypeLink",
  boolean: "colTypeBoolean",
  select: "colTypeSelect",
};

/** "Area (m²)" -> "areaM2", "Short note" -> "shortNote", "2024 Price" -> "price"; unique among `taken`. */
export function fieldKey(label: string, taken: string[]): string {
  const words = label
    .toLocaleLowerCase("tr")
    .replace(/[çğıöşü]/g, (c) => ({ ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" })[c] ?? c)
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
  // The key starts with a lowercase letter: "2024 Price" -> "price".
  const joined = words.map((w, i) => (i === 0 ? w : w[0].toUpperCase() + w.slice(1))).join("").replace(/^[0-9]+/, "");
  const base = joined ? joined[0].toLowerCase() + joined.slice(1) : "field";
  let key = base.slice(0, 40);
  // A suffix never takes the key past 40 characters.
  for (let n = 2; taken.includes(key); n++) key = `${base.slice(0, 40 - String(n).length)}${n}`;
  return key;
}

/** The entry's name in the list: its first text field, or its slug. */
function entryTitle(collection: Collection, entry: CollectionEntry): string {
  const titleKey = collection.fields.find((f) => f.type === "text")?.key;
  const v = titleKey ? entry.data[titleKey] : undefined;
  return typeof v === "string" && v.trim() ? v : entry.slug;
}

export function CollectionsPanel({
  collections,
  onChange,
  onClose,
  altLang,
}: {
  collections: Collection[];
  onChange: (next: Collection[]) => void;
  onClose: () => void;
  /** The site's second language, whose code an entry page address cannot take. */
  altLang?: string;
}) {
  const lang = useLang();
  const [open, setOpen] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState("");
  const current = collections.find((c) => c.name === open);

  const add = () => {
    const label = newLabel.trim();
    if (!label) return;
    const name = collectionName(label, collections.map((c) => c.name));
    const titleField: CollectionField = { key: "title", label: ui(lang, "colDefaultTitle"), type: "text" };
    onChange([...collections, { name, label, fields: [titleField], entries: [] }]);
    setNewLabel("");
    setOpen(name);
  };

  const update = (next: Collection) => onChange(collections.map((c) => (c.name === next.name ? next : c)));

  return (
    <aside className="kiln-panel flex h-full w-full flex-col overflow-y-auto bg-white">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-[#ececee] bg-white/95 px-5 py-3.5 backdrop-blur">
        <div className="flex min-w-0 items-center gap-2">
          {current ? (
            <button type="button" className={quiet} onClick={() => setOpen(null)}>
              ← {ui(lang, "colBack")}
            </button>
          ) : null}
          <h2 className="truncate text-[15px] font-semibold tracking-[-0.01em] text-[#18181b]">
            {current ? current.label || current.name : ui(lang, "collections")}
          </h2>
        </div>
        <button type="button" onClick={onClose} className={quiet}>
          {ui(lang, "close")}
        </button>
      </header>

      {current ? (
        <CollectionEditor
          lang={lang}
          collection={current}
          altLang={altLang}
          onChange={update}
          onDelete={() => {
            const count = current.entries?.length ?? 0;
            if (!window.confirm(ui(lang, "colDeleteConfirm", { name: current.label || current.name, count }))) return;
            onChange(collections.filter((c) => c.name !== current.name));
            setOpen(null);
          }}
        />
      ) : (
        <>
          <section className={section}>
            <p className="mb-4 text-[12px] leading-relaxed text-[#52525b]">{ui(lang, "colIntro")}</p>
            {collections.length ? (
              <ul className="flex flex-col divide-y divide-[#f1f1f3] rounded-lg border border-[#ececee]">
                {collections.map((c) => (
                  <li key={c.name}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-[#fafafa]"
                      onClick={() => setOpen(c.name)}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-medium text-[#18181b]">{c.label || c.name}</span>
                        <span className="block truncate font-mono text-[11px] text-[#8b8b94]">/{c.name}.json</span>
                      </span>
                      <span className="shrink-0 text-[12px] text-[#71717a]">
                        {ui(lang, "colEntryCount", { count: c.entries?.length ?? 0 })}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
          <section className={section}>
            <h3 className={legend}>{ui(lang, "colNew")}</h3>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                add();
              }}
            >
              <input
                className={control}
                value={newLabel}
                placeholder={ui(lang, "colNewPlaceholder")}
                aria-label={ui(lang, "colNew")}
                onChange={(e) => setNewLabel(e.target.value)}
              />
              <button
                type="submit"
                className={button}
                disabled={!newLabel.trim() || collections.length >= COLLECTION_LIMIT.collections}
              >
                {ui(lang, "colAdd")}
              </button>
            </form>
          </section>
        </>
      )}
    </aside>
  );
}

function CollectionEditor({
  lang,
  collection,
  onChange,
  onDelete,
  altLang,
}: {
  lang: Lang;
  collection: Collection;
  onChange: (next: Collection) => void;
  onDelete: () => void;
  altLang?: string;
}) {
  const [openEntry, setOpenEntry] = useState<string | null>(null);
  const entries = collection.entries ?? [];
  // Fields and entries added since the panel opened: only these take their
  // key or address from the first name typed, never an older or imported one.
  const fresh = useRef({ fields: new Set<string>(), entries: new Set<string>() }).current;
  // Entry pages take /<name>/: not possible under every name (lib/collections-core).
  const pagesBlocked = entryPagesIssue(collection.name, altLang) as "reserved" | "altLang" | null;
  const patch = (part: Partial<Collection>) => onChange({ ...collection, ...part });
  const setField = (i: number, field: CollectionField) =>
    patch({ fields: collection.fields.map((f, j) => (j === i ? field : f)) });
  /** A field changed, and each entry's data with it. */
  const replaceField = (i: number, field: CollectionField, data: (d: Record<string, unknown>) => Record<string, unknown>) =>
    patch({
      fields: collection.fields.map((f, j) => (j === i ? field : f)),
      entries: entries.map((e) => {
        const next = data(e.data);
        return next === e.data ? e : { ...e, data: next };
      }),
    });
  const setEntry = (slug: string, entry: CollectionEntry) =>
    patch({ entries: entries.map((e) => (e.slug === slug ? entry : e)) });

  /*
    A field added with the default name gets its key from the name typed
    over it, once; the entries' values move with it. After that the key
    stays, so renaming a field never breaks the entry files.
  */
  const renameNewField = (i: number) => {
    const field = collection.fields[i];
    const auto = fieldKey(ui(lang, "colNewField"), []);
    if (!fresh.fields.has(field.key) || !new RegExp(`^${auto}\\d*$`).test(field.key) || !field.label.trim()) return;
    // A key some entry already holds (from an entry file written by hand) is taken too.
    const held = entries.flatMap((e) => Object.keys(e.data)).filter((k) => k !== field.key);
    const key = fieldKey(field.label, [...collection.fields.filter((_, j) => j !== i).map((f) => f.key), ...held]);
    if (key === field.key || key.startsWith(auto)) return;
    fresh.fields.delete(field.key);
    patch({
      fields: collection.fields.map((f, j) => (j === i ? { ...f, key } : f)),
      entries: entries.map((e) => {
        if (!(field.key in e.data)) return e;
        const { [field.key]: value, ...rest } = e.data;
        return { ...e, data: { ...rest, [key]: value } };
      }),
    });
  };

  const addEntry = () => {
    const slug = entrySlug(ui(lang, "colNewEntry"), entries.map((e) => e.slug));
    const data = Object.fromEntries(collection.fields.map((f) => [f.key, emptyValue(f)]));
    patch({ entries: [...entries, { slug, data }] });
    fresh.entries.add(slug);
    setOpenEntry(slug);
  };

  return (
    <>
      <section className={section}>
        <label className="flex flex-col gap-1">
          <span className={rowLabel}>{ui(lang, "colLabel")}</span>
          <input className={control} value={collection.label} onChange={(e) => patch({ label: e.target.value })} />
        </label>
        <p className="mt-2 text-[11px] leading-relaxed text-[#71717a]">
          {ui(lang, "colFiles", { name: collection.name })}
        </p>
        <label className="mt-3 flex items-start gap-2 text-[12px] leading-snug text-[#52525b]">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={Boolean(collection.pages)}
            disabled={!collection.pages && pagesBlocked !== null}
            onChange={(e) => patch({ pages: e.target.checked || undefined })}
          />
          <span>{ui(lang, "colPages", { name: collection.name })}</span>
        </label>
        {pagesBlocked ? (
          <p className="mt-1 text-[11px] leading-relaxed text-[#b45309]">
            {ui(lang, pagesBlocked === "reserved" ? "colPagesReserved" : "colPagesAltLang", { name: collection.name })}
          </p>
        ) : null}
      </section>

      <section className={section}>
        <h3 className={legend}>{ui(lang, "colFields")}</h3>
        <ul className="flex flex-col gap-3">
          {collection.fields.map((field, i) => (
            <li key={field.key} className="rounded-lg border border-[#ececee] p-3">
              <div className="flex gap-2">
                <input
                  className={`${controlBase} min-w-0 flex-1`}
                  value={field.label}
                  aria-label={ui(lang, "colFieldLabel")}
                  onChange={(e) => setField(i, { ...field, label: e.target.value })}
                  onBlur={() => renameNewField(i)}
                />
                <select
                  // Not the full-width control: next to the name, the type takes a fixed width.
                  className={`${controlBase} w-36 shrink-0`}
                  value={field.type}
                  aria-label={ui(lang, "colFieldType")}
                  onChange={(e) => {
                    const type = e.target.value as CollectionFieldType;
                    // Turned into a choice: the short texts and numbers the entries hold become the choices.
                    const held = entries
                      .map((x) => x.data[field.key])
                      .filter(isFilled)
                      .map(asChoice)
                      .filter((v): v is string => v !== null);
                    // A choice list is kept when the type changes away, so a type picked
                    // by mistake and picked back loses no choices.
                    const options = type === "select" ? [...new Set([...(field.options ?? []), ...held])] : field.options;
                    const next: CollectionField = { ...field, type, options };
                    // Each value is carried over where it fits; a filled value that does
                    // not fit is only dropped once the user says so.
                    const converted = entries.map((x) => convertValue(x.data[field.key], next));
                    const lost = converted.filter((c) => !c.kept).length;
                    if (lost && !window.confirm(ui(lang, "colTypeLoses", { count: lost }))) return;
                    let n = 0;
                    replaceField(i, next, (data) => ({ ...data, [field.key]: converted[n++].value }));
                  }}
                >
                  {(FIELD_TYPES as CollectionFieldType[]).map((t) => (
                    <option key={t} value={t}>
                      {ui(lang, TYPE_KEYS[t])}
                    </option>
                  ))}
                </select>
              </div>
              {field.type === "select" ? (
                <OptionsInput
                  className={`${control} mt-2`}
                  options={field.options ?? []}
                  placeholder={ui(lang, "colOptionsPlaceholder")}
                  label={ui(lang, "colOptions")}
                  onChange={(options) => setField(i, { ...field, options })}
                  onDone={(options) => {
                    // Once the list is done, an entry holding a choice no longer in it
                    // is cleared, if the user says so; typing never clears anything.
                    // A no keeps the entries as they are and puts their choices back
                    // in the list, so no entry holds a value the list does not offer
                    // (the downloaded project's check would refuse it).
                    const held = entries
                      .map((x) => x.data[field.key])
                      .filter((v): v is string => typeof v === "string" && v !== "" && !options.includes(v));
                    const stale = held.length;
                    if (!stale) return;
                    if (!window.confirm(ui(lang, "colOptionsStale", { count: stale }))) {
                      setField(i, { ...field, options: [...options, ...new Set(held)] });
                      return;
                    }
                    replaceField(i, { ...field, options }, (data) => {
                      const v = data[field.key];
                      return typeof v === "string" && v !== "" && !options.includes(v) ? { ...data, [field.key]: "" } : data;
                    });
                  }}
                />
              ) : null}
              <div className="mt-2 flex items-center justify-between">
                <code className="text-[11px] text-[#8b8b94]">{field.key}</code>
                <button
                  type="button"
                  className={danger}
                  disabled={collection.fields.length <= 1}
                  onClick={() => {
                    // The field's values go with it (an image left behind would still need
                    // alt text), after the user says so when any entry has one.
                    const filled = entries.filter((x) => isFilled(x.data[field.key])).length;
                    if (filled && !window.confirm(ui(lang, "colRemoveFieldConfirm", { name: field.label || field.key, count: filled }))) return;
                    patch({
                      fields: collection.fields.filter((_, j) => j !== i),
                      entries: entries.map((e) => {
                        if (!(field.key in e.data)) return e;
                        const { [field.key]: _gone, ...rest } = e.data;
                        return { ...e, data: rest };
                      }),
                    });
                  }}
                >
                  {ui(lang, "colRemoveField")}
                </button>
              </div>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className={`${button} mt-3`}
          disabled={collection.fields.length >= COLLECTION_LIMIT.fields}
          onClick={() => {
            const label = ui(lang, "colNewField");
            const key = fieldKey(label, [...collection.fields.map((f) => f.key), ...entries.flatMap((e) => Object.keys(e.data))]);
            fresh.fields.add(key);
            patch({ fields: [...collection.fields, { key, label, type: "text" }] });
          }}
        >
          {ui(lang, "colAddField")}
        </button>
        <p className="mt-2 text-[11px] leading-relaxed text-[#71717a]">{ui(lang, "colKeyNote")}</p>
      </section>

      <section className={section}>
        <h3 className={legend}>{ui(lang, "colEntries")}</h3>
        {entries.length ? (
          <ul className="flex flex-col gap-2">
            {entries.map((entry) => (
              <li key={entry.slug} className="rounded-lg border border-[#ececee]">
                <button
                  type="button"
                  aria-expanded={openEntry === entry.slug}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-[#fafafa]"
                  onClick={() => setOpenEntry(openEntry === entry.slug ? null : entry.slug)}
                >
                  <span className="truncate text-[13px] text-[#18181b]">{entryTitle(collection, entry)}</span>
                  <span className="shrink-0 font-mono text-[11px] text-[#8b8b94]">{entry.slug}</span>
                </button>
                {openEntry === entry.slug ? (
                  <EntryForm
                    lang={lang}
                    collection={collection}
                    entry={entry}
                    fresh={fresh.entries.has(entry.slug)}
                    taken={entries.map((e) => e.slug).filter((s) => s !== entry.slug)}
                    onChange={(next) => {
                      setEntry(entry.slug, next);
                      if (next.slug !== entry.slug) {
                        fresh.entries.delete(entry.slug);
                        setOpenEntry(next.slug);
                      }
                    }}
                    onDelete={() => {
                      if (!window.confirm(ui(lang, "colDeleteEntryConfirm", { name: entryTitle(collection, entry) }))) return;
                      patch({ entries: entries.filter((e) => e.slug !== entry.slug) });
                      setOpenEntry(null);
                    }}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[12px] text-[#71717a]">{ui(lang, "colNoEntries")}</p>
        )}
        <button
          type="button"
          className={`${button} mt-3`}
          disabled={entries.length >= COLLECTION_LIMIT.entries}
          onClick={addEntry}
        >
          {ui(lang, "colAddEntry")}
        </button>
      </section>

      <section className={section}>
        <button type="button" className={danger} onClick={onDelete}>
          {ui(lang, "colDelete")}
        </button>
      </section>
    </>
  );
}

function EntryForm({
  lang,
  collection,
  entry,
  fresh,
  taken,
  onChange,
  onDelete,
}: {
  lang: Lang;
  collection: Collection;
  entry: CollectionEntry;
  /** Added since the panel opened: its address may still follow its title. */
  fresh: boolean;
  taken: string[];
  onChange: (next: CollectionEntry) => void;
  onDelete: () => void;
}) {
  const [slugText, setSlugText] = useState(entry.slug);
  // The title as it stood when its box got focus: leaving the box unchanged moves nothing.
  const [titleBefore, setTitleBefore] = useState<string | null>(null);
  // A number the browser cannot read yet ("1.", "-") is not written as empty.
  const [badNumber, setBadNumber] = useState<string | null>(null);
  const setValue = (key: string, value: unknown) => onChange({ ...entry, data: { ...entry.data, [key]: value } });
  const slugTaken = taken.includes(slugText);
  const slugValid = ENTRY_SLUG_PATTERN.test(slugText);
  const titleKey = collection.fields.find((f) => f.type === "text")?.key;
  const autoSlug = new RegExp(`^${entrySlug(ui(lang, "colNewEntry"), [])}(-\\d+)?$`);

  return (
    <div className="flex flex-col gap-3 border-t border-[#f1f1f3] px-3 py-3">
      {collection.fields.map((field) => {
        const value = entry.data[field.key];
        const id = `entry-${entry.slug}-${field.key}`;
        // A new entry's address follows its title once the title is typed;
        // after that the address is changed only by hand.
        const isTitle = field.key === titleKey;
        const onTitleBlur = () => {
          const before = titleBefore;
          setTitleBefore(null);
          if (!isTitle || !fresh || !autoSlug.test(entry.slug)) return;
          const title = typeof entry.data[field.key] === "string" ? (entry.data[field.key] as string) : "";
          if (!title.trim() || title === before) return;
          const slug = entrySlug(title, taken);
          setSlugText(slug);
          onChange({ ...entry, slug });
        };
        return (
          <div key={field.key} className="flex flex-col gap-1">
            <label htmlFor={id} className={rowLabel}>
              {field.label}
            </label>
            {field.type === "textarea" ? (
              <textarea
                id={id}
                className={`${control} min-h-[72px]`}
                value={typeof value === "string" ? value : ""}
                onChange={(e) => setValue(field.key, e.target.value)}
              />
            ) : field.type === "number" ? (
              <>
              <input
                id={id}
                className={control}
                type="number"
                aria-invalid={badNumber === field.key || undefined}
                // While the box holds what is not a number yet, React is given "" (what
                // the box itself reports), so it does not put the last number back.
                value={badNumber === field.key ? "" : typeof value === "number" ? value : ""}
                onChange={(e) => {
                  // An empty box can mean "cleared" or "not a number yet": only the first is written.
                  if (e.target.validity.badInput) {
                    setBadNumber(field.key);
                    return;
                  }
                  setBadNumber(null);
                  setValue(field.key, e.target.value === "" ? null : Number(e.target.value));
                }}
              />
              {badNumber === field.key ? (
                <span className="text-[11px] text-[#b45309]">{ui(lang, "colNotANumber")}</span>
              ) : null}
              </>
            ) : field.type === "date" ? (
              <input
                id={id}
                className={control}
                type="date"
                value={typeof value === "string" ? value : ""}
                onChange={(e) => setValue(field.key, e.target.value)}
              />
            ) : field.type === "boolean" ? (
              <input
                id={id}
                type="checkbox"
                className="h-4 w-4"
                checked={value === true}
                onChange={(e) => setValue(field.key, e.target.checked)}
              />
            ) : field.type === "select" ? (
              <select
                id={id}
                className={control}
                value={typeof value === "string" ? value : ""}
                onChange={(e) => setValue(field.key, e.target.value)}
              >
                <option value="">—</option>
                {/* A choice kept after it left the list stays visible, so it can be changed. */}
                {typeof value === "string" && value !== "" && !(field.options ?? []).includes(value) ? (
                  <option value={value}>{ui(lang, "colOptionGone", { value })}</option>
                ) : null}
                {(field.options ?? []).map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            ) : field.type === "image" ? (
              <ImagePicker
                value={value && typeof value === "object" ? (value as Image) : undefined}
                onChange={(image) => setValue(field.key, image)}
              />
            ) : (
              <input
                id={id}
                className={control}
                onFocus={() => isTitle && setTitleBefore(typeof value === "string" ? value : "")}
                onBlur={onTitleBlur}
                type={field.type === "link" ? "url" : "text"}
                inputMode={field.type === "link" ? "url" : undefined}
                value={typeof value === "string" ? value : ""}
                onChange={(e) => setValue(field.key, e.target.value)}
              />
            )}
          </div>
        );
      })}
      <div className="flex flex-col gap-1">
        <label htmlFor={`entry-${entry.slug}-slug`} className={rowLabel}>
          {ui(lang, "colSlug")}
        </label>
        <input
          id={`entry-${entry.slug}-slug`}
          className={`${control} font-mono`}
          value={slugText}
          onChange={(e) => setSlugText(e.target.value.toLowerCase())}
          onBlur={() => {
            if (slugValid && !slugTaken && slugText !== entry.slug) onChange({ ...entry, slug: slugText });
            else setSlugText(entry.slug);
          }}
        />
        {!slugValid || slugTaken ? (
          <span className="text-[11px] text-[#a12a2a]">{ui(lang, slugTaken ? "colSlugTaken" : "colSlugInvalid")}</span>
        ) : (
          <span className="text-[11px] text-[#71717a]">
            content/collections/{collection.name}/{slugText}.json
          </span>
        )}
      </div>
      <div>
        <button type="button" className={danger} onClick={onDelete}>
          {ui(lang, "colDeleteEntry")}
        </button>
      </div>
    </div>
  );
}

const splitOptions = (text: string) => text.split(",").map((o) => o.trim()).filter(Boolean);

/**
 * The options of a choice field, typed as one line: "Full size, Half size".
 * The line is kept as typed while the box has focus, so a space or a comma
 * can be written; the options it holds are passed on with each key.
 */
function OptionsInput({
  options,
  onChange,
  onDone,
  label,
  placeholder,
  className,
}: {
  options: string[];
  onChange: (options: string[]) => void;
  /** When the box loses focus, with the options it holds. */
  onDone?: (options: string[]) => void;
  label: string;
  placeholder: string;
  className: string;
}) {
  const [text, setText] = useState<string | null>(null);
  // The list as it stood when the box got focus: each key passes the list on,
  // so only this tells whether leaving the box changed anything.
  const [before, setBefore] = useState<string[]>([]);
  return (
    <input
      className={className}
      value={text ?? options.join(", ")}
      placeholder={placeholder}
      aria-label={label}
      onFocus={() => {
        setText(options.join(", "));
        setBefore(options);
      }}
      onChange={(e) => {
        setText(e.target.value);
        onChange(splitOptions(e.target.value));
      }}
      onBlur={() => {
        // Only a list that changed is passed on: reading the box asks nothing.
        if (text !== null && splitOptions(text).join("\n") !== before.join("\n")) onDone?.(splitOptions(text));
        setText(null);
      }}
    />
  );
}

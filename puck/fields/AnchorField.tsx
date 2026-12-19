import { FieldLabel, type CustomFieldRender, createUsePuck } from "@puckeditor/core";

const usePuck = createUsePuck();
import { useState } from "react";
import { fieldText } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { slugBase } from "@/lib/pages-core.mjs";

/**
 * Bölüm kimliği — sayfa içi çapa hedefi (#hizmetler).
 *
 * Girilen metni otomatik slug'a çevirir: Türkçe karakterler sadeleşir,
 * aksan düşer, boşluk tireye döner (kural lib/pages-core.mjs'te, sayfa
 * adresleriyle aynı). Kullanıcı "Hizmetler" yazar, alan "hizmetler"
 * saklar ve altında "#hizmetler" olarak gösterir.
 *
 * İki sessiz hata burada yakalanıyor:
 *  · yalnızca simge/emoji girilirse slug boş kalıyor ve id hiç basılmıyordu
 *  · aynı kimlik iki blokta kullanılırsa tarayıcı ilkine gidiyor, diğerine
 *    verilen bağlantılar sessizce yanlış yere düşüyordu
 */
export function slugify(value: string): string {
  return slugWhileTyping(value).replace(/-+$/, "");
}

/**
 * Yazılırken gösterilen biçim: sondaki tire SİLİNMİYOR. Her tuşta tam
 * slugify uygulanınca "a b" yazmak "ab" veriyordu — boşluk tireye dönüp
 * hemen siliniyor, sonraki harf bitişiyordu. Saklanan değer yine slugify.
 */
export function slugWhileTyping(value: string): string {
  return slugBase(value).replace(/^-+/, "");
}

const control =
  "w-full rounded border border-[#c3c8ce] bg-white px-2 py-1.5 text-[13px] text-[#181818] outline-none focus:border-[#181818]";
const warnings = "mt-1 rounded bg-[#fdf3e7] px-2 py-1 text-[11px] leading-snug text-[#7a4a12]";

export const AnchorField: CustomFieldRender<string | undefined> = ({
  field,
  value,
  onChange,
  readOnly,
}) => {
  const lang = useLang();
  const content = usePuck((s) => s.appState.data.content);
  const selectedItem = usePuck((s) => s.selectedItem);
  const slug = value ?? "";
  // Kullanıcının yazdığı ham metin: "###" ya da yalnızca emoji girildiğinde
  // slug boş kalıyor ve id hiç basılmıyordu — sessiz kalmasın.
  const [raw, setHam] = useState("");
  const invalid = raw.trim().length > 0 && slug.length === 0;
  // Kutuda görünen metin. Saklanan değerden yalnızca sondaki tireyle ayrılabilir;
  // değer dışarıdan değiştiyse (geri al, başka blok) taslak bırakılıyor.
  const [draft, setDraft] = useState<string | null>(null);
  const displayed = draft !== null && slugify(draft) === slug ? draft : slug;

  // Aynı kimliği kullanan BAŞKA bir blok var mı?
  const conflict =
    !!slug &&
    (content ?? []).some((item) => {
      const props = item.props as { id?: string; anchorId?: string };
      const isSelf = props.id === (selectedItem?.props as { id?: string } | undefined)?.id;
      return !isSelf && props.anchorId === slug;
    });

  return (
    <FieldLabel label={field.label ?? "Section id"}>
      <input
        className={control}
        type="text"
        disabled={readOnly}
        value={displayed}
        placeholder={fieldText(lang, "anchorPlaceholder")}
        spellCheck={false}
        onChange={(e) => {
          setHam(e.currentTarget.value);
          setDraft(slugWhileTyping(e.currentTarget.value));
          onChange(slugify(e.currentTarget.value));
        }}
        // Alandan çıkınca sondaki tire de gider: kutu saklanan değeri gösterir.
        onBlur={() => setDraft(null)}
      />
      <p className="mt-1 text-[11px] leading-snug text-[#8b949e]">
        {slug
          ? fieldText(lang, "anchorHintSet", { slug: `#${slug}` })
          : fieldText(lang, "anchorHintEmpty")}
      </p>
      {invalid ? (
        <p className={warnings}>{fieldText(lang, "anchorInvalid", { raw: raw.slice(0, 20) })}</p>
      ) : null}
      {conflict ? <p className={warnings}>{fieldText(lang, "anchorDuplicate")}</p> : null}
    </FieldLabel>
  );
};

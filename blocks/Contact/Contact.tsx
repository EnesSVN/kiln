import { resp } from "@/lib/responsive";
import { bt } from "@/lib/block-text";
import { Reveal } from "@/lib/Reveal";
import { btnPrimary, container, frame, heading, navLink } from "@/lib/styles";
import type { Animation, Responsive } from "@/lib/types";

export type ContactProps = {
  /**
   * Bölüm kimliği — HTML id niteliği. Sayfa içi çapa bağlantıları
   * (#hizmetler) buna bağlanır. Boşsa nitelik hiç basılmaz.
   */
  anchorId?: string;
  title?: string;
  subtitle?: string;
  /**
   * Formun gideceği e-posta adresi. formAction boşsa kullanılır; bu da
   * boşsa iletişim bilgilerindeki e-postaya düşülür.
   */
  email: string;
  /**
   * Formun gönderileceği adres (form servisi ya da kendi uç noktanız).
   * Doluysa form buraya normal POST olarak gider; boşsa mailto'ya düşülür.
   */
  formAction?: string;
  contact: { phone?: string; email?: string; address?: string; hours?: string };
  /** Harita gömme adresi (ör. OpenStreetMap embed). Boşsa harita çıkmaz. */
  mapEmbedUrl?: string;
  /** Sitenin dili; Render veriyor. Sabit metinler için. */
  lang?: string;
  submitLabel?: string;
  /**
   * Form alanlarının etiketleri.
   *
   * Bloğa gömülüydüler: İngilizce bir site kurup indirdiğinizde form
   * "İsim / Telefon / Mesaj" diyordu ve editörde düzeltilecek yer yoktu.
   */
  formLabels?: { name?: string; phone?: string; message?: string };
  /** Verilmezse temanın yoğunluk ayarından gelir. */
  padding?: Responsive<number>;
  animation?: Animation;
};

const label = "flex flex-col gap-[calc(var(--space)/2)] text-[length:var(--fs-body)]";
// Kenarlık şart: yüzey tek başına "buraya yazılır" demiyor, koyu temada
// alanlar sayfa zeminiyle neredeyse aynı görünüyordu.
const input =
  "min-h-[44px] w-full rounded-[var(--radius)] border border-[color:var(--c-field)] bg-[var(--c-surface)] px-[calc(var(--space)/2)] py-[calc(var(--space)/2)] text-[length:var(--fs-body)] text-[color:var(--c-fg)] outline-none focus-visible:border-[color:var(--c-primary)] focus-visible:ring-2 focus-visible:ring-[var(--c-primary)]";

/**
 * İletişim — solda form, sağda bilgiler + harita.
 *
 * Form JS'SİZ. Gideceği yer sırayla şuradan seçilir:
 *
 * - formAction doluysa form oraya düz bir POST atar. Arka uç yok (v1 kararı),
 *   bu yüzden gönderiyi bir form servisi ya da sitenin sahibinin kendi uç
 *   noktası karşılar. Bu yol her tarayıcıda ve telefonda çalışır.
 * - Yoksa formun e-postası, o da boşsa iletişim bilgilerindeki e-posta
 *   kullanılır: action="mailto:…". Gönder'e basınca tarayıcı ziyaretçinin
 *   e-posta istemcisini açar; telefonlarda ve web postası kullananlarda
 *   çoğu zaman hiçbir şey gitmez. Sadece yedek.
 * - Hiçbiri yoksa form HİÇ BASILMAZ. Eskiden action="mailto:" kalıyordu:
 *   ziyaretçi formu doldurup gönderdiğini sanıyor, mesaj hiçbir yere
 *   gitmiyordu. Editör bu durumda uyarı gösteriyor.
 */
export function Contact({
  anchorId,
  title,
  subtitle,
  email,
  formAction,
  contact,
  mapEmbedUrl,
  submitLabel,
  formLabels,
  padding,
  animation,
  lang,
}: ContactProps) {
  const target = formTarget({ formAction, email, contact });
  // Alan adları form servisine giden anahtarlar. Sitenin dilinde olsunlar:
  // İngilizce bir sitenin servisine "isim/telefon/mesaj" gidiyordu.
  const isTurkish = (lang ?? "").toLowerCase().startsWith("tr");
  const field = isTurkish
    ? { name: "isim", phone: "telefon", message: "mesaj" }
    : { name: "name", phone: "phone", message: "message" };
  return (
    <section
      id={anchorId || undefined}
      className={`bg-[var(--c-bg)] ${padding === undefined ? "p-[var(--pad-section)]" : resp(padding, "p")}`}
    >
      <Reveal anim={animation} className={`${container} flex flex-col gap-[var(--space-lg)]`}>
        {title || subtitle ? (
          <div className="flex flex-col gap-[var(--space)]">
            {title ? (
              <h2 className={`${heading} text-[length:var(--fs-h2)] text-balance`}>{title}</h2>
            ) : null}
            {subtitle ? (
              <p className="whitespace-pre-line max-w-[65ch] leading-[1.6] text-[length:var(--fs-body)] text-[color:var(--c-muted)]">
                {subtitle}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className={`grid gap-[var(--space-lg)]${target ? " md:grid-cols-2" : ""}`}>
          {/* Sol: form */}
          {target ? (
            <form
              action={target.action}
              method="post"
              encType={target.mailto ? "text/plain" : undefined}
              className="flex flex-col gap-[var(--space)]"
            >
              <label className={label}>
                <span className="text-[color:var(--c-muted)]">
                  {formLabels?.name || bt(lang, "formName")}
                </span>
                <input className={input} type="text" name={field.name} autoComplete="name" required />
              </label>
              <label className={label}>
                <span className="text-[color:var(--c-muted)]">
                  {formLabels?.phone || bt(lang, "formPhone")}
                </span>
                <input className={input} type="tel" name={field.phone} autoComplete="tel" required />
              </label>
              <label className={label}>
                <span className="text-[color:var(--c-muted)]">
                  {formLabels?.message || bt(lang, "formMessage")}
                </span>
                <textarea className={`${input} min-h-[120px]`} name={field.message} rows={4} required />
              </label>
              {/* Etiket silinmişse adsız düğme basılmasın: dilin varsayılanı.
                  Editörde metin yerine tuvalde yazılabilir bir öğe geliyor;
                  o olduğu gibi basılıyor ki boşken de içine yazılabilsin. */}
              <button type="submit" className={`${btnPrimary} w-full sm:w-auto`}>
                {typeof submitLabel === "string" || submitLabel == null
                  ? submitLabel?.trim() || bt(lang, "formSend")
                  : submitLabel}
              </button>
            </form>
          ) : null}

          {/* Sağ: bilgiler + harita */}
          <div className="flex flex-col gap-[var(--space-lg)]">
            <ul className="flex flex-col gap-[var(--space)] text-[length:var(--fs-body)] leading-[1.6] text-[color:var(--c-muted)]">
              {contact.phone ? (
                <li>
                  <a href={`tel:${contact.phone.replace(/\s/g, "")}`} className={navLink}>
                    {contact.phone}
                  </a>
                </li>
              ) : null}
              {contact.email ? (
                <li>
                  <a href={`mailto:${contact.email}`} className={navLink}>
                    {contact.email}
                  </a>
                </li>
              ) : null}
              {contact.address ? <li className="whitespace-pre-line">{contact.address}</li> : null}
              {contact.hours ? <li>{contact.hours}</li> : null}
            </ul>

            {mapEmbedUrl ? (
              <div className={frame}>
                <iframe
                  src={mapEmbedUrl}
                  title={bt(lang, "locationMap")}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="aspect-[4/3] w-full border-0"
                />
              </div>
            ) : null}
          </div>
        </div>
      </Reveal>
    </section>
  );
}

/**
 * Formun gideceği yer: önce form adresi, sonra formun e-postası, sonra
 * iletişim e-postası. Hiçbiri yoksa null — form basılmaz. Editör de aynı
 * işlevle "bu form hiçbir yere gitmiyor" uyarısını veriyor.
 */
export function formTarget(p: {
  formAction?: unknown;
  email?: unknown;
  contact?: { email?: unknown } | null;
}): { action: string; mailto: boolean } | null {
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const path = text(p.formAction);
  if (path) return { action: path, mailto: false };
  const mail = text(p.email) || text(p.contact?.email);
  return mail ? { action: `mailto:${mail}`, mailto: true } : null;
}

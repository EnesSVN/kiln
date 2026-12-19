import { useEffect, useRef, useState } from "react";
import { blocks } from "@/blocks";
import { type Lang, type UIKey, ui } from "@/lib/i18n";
import { type OzelSorun, ozelBlokDerle } from "@/lib/ozel-blok";
import { OZEL_SINIR, ozelBlokKullanimi } from "@/lib/ozel-blok-core.mjs";
import type { Site } from "@/lib/types";

/**
 * Kendi blokların paneli: listele, yaz, .tsx dosyasından aç, kaydet, sil.
 *
 * Kaydetmeden önce kaynak tarayıcıda derlenip çalıştırılıyor
 * (lib/ozel-blok.ts). Hata varsa blok kaydedilmiyor ve satırıyla
 * gösteriliyor; uyarılar (sabit renk, alt'sız görsel…) kaydı durdurmuyor.
 *
 * Studio'ya ait, çıktıya GİTMEZ.
 */

const section = "border-b border-[#ececee] px-5 py-5";
const kucukDugme =
  "rounded border border-[#e4e4e7] bg-white px-2 py-1 text-[12px] text-[#18181b] hover:border-[#181818]";

/** Yeni bloğun başlangıç kodu. Kiln'in kurallarına uyan küçük, çalışan bir örnek. */
export function baslangicKodu(lang: Lang): string {
  const tr = lang === "tr";
  return `import { Reveal } from "@/lib/Reveal";
import { container, heading } from "@/lib/styles";
import type { Animation, Image } from "@/lib/types";

export const label = "${tr ? "Duyuru kutusu" : "Notice box"}";

export const fields = {
  title: { type: "text", label: "${tr ? "Başlık" : "Title"}" },
  body: { type: "textarea", label: "${tr ? "Metin" : "Text"}" },
  image: { type: "image", label: "${tr ? "Görsel" : "Image"}" },
};

export const defaultProps = {
  title: "${tr ? "Yeni bir şey var" : "Something new"}",
  body: "${tr ? "Bu blok senin kodun. Sağ taraftaki alanlardan düzenlenebiliyor." : "This block is your own code. Edit it from the fields on the right."}",
  image: { src: "", alt: "" },
};

export default function ${tr ? "DuyuruKutusu" : "NoticeBox"}({
  title,
  body,
  image,
  animation,
}: {
  title: string;
  body: string;
  image?: Image;
  animation?: Animation;
}) {
  return (
    <section className="bg-[var(--c-bg)] p-[var(--pad-section)] text-[var(--c-fg)]">
      <Reveal anim={animation} className={container}>
        <div className="rounded-[var(--radius)] border border-[var(--c-border)] p-8">
          <h2 className={heading}>{title}</h2>
          <p className="mt-3 text-[var(--c-muted)]">{body}</p>
          {image?.src ? (
            <img src={image.src} alt={image.alt} loading="lazy" className="mt-6 w-full rounded-[var(--radius)]" />
          ) : null}
        </div>
      </Reveal>
    </section>
  );
}
`;
}

function SorunListesi({ baslik, sorunlar, ton, lang }: { baslik: string; sorunlar: OzelSorun[]; ton: "hata" | "uyari"; lang: Lang }) {
  if (!sorunlar.length) return null;
  const renk = ton === "hata" ? "bg-[#fbeaea] text-[#a12a2a]" : "bg-[#fdf3e7] text-[#7a4a12]";
  return (
    <div className={`mt-3 rounded px-3 py-2 text-[12px] leading-snug ${renk}`} role={ton === "hata" ? "alert" : "status"}>
      <p className="font-semibold">{baslik}</p>
      <ul className="mt-1 list-disc pl-4">
        {sorunlar.map((s, i) => (
          <li key={i}>
            {s.satir ? `${ui(lang, "customLine", { line: s.satir })}: ` : ""}
            {ui(lang, `ozel_${s.kod}` as UIKey, { detail: s.ayrinti ?? "" })}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function OzelBloklarPanel({
  lang,
  site,
  onSave,
  onDelete,
  onClose,
}: {
  lang: Lang;
  site: Site;
  onSave: (source: string, eskiAd?: string) => void;
  onDelete: (ad: string) => void;
  onClose: () => void;
}) {
  const liste = site.custom ?? [];
  // null: liste görünümü; "" : yeni blok; diğer: düzenlenen bloğun adı.
  const [secili, setSecili] = useState<string | null>(null);
  const [kaynak, setKaynak] = useState("");
  // Esc'ten sonraki Tab kod alanından çıkıyor (aşağıda).
  const sekmedenCik = useRef(false);
  const [hatalar, setHatalar] = useState<OzelSorun[]>([]);
  const [uyarilar, setUyarilar] = useState<OzelSorun[]>([]);
  const [mesaj, setMesaj] = useState<string | null>(null);
  const [mesgul, setMesgul] = useState(false);
  const dosyaRef = useRef<HTMLInputElement>(null);

  const ac = (ad: string | null, metin: string) => {
    setSecili(ad);
    setKaynak(metin);
    setHatalar([]);
    setUyarilar([]);
    setMesaj(null);
  };

  // Var olan bir blok açılınca sorunlarını hemen göster: derlenemeyen bir
  // blok tuvalde yer tutucu olarak duruyor, kullanıcı nedenini burada görsün.
  useEffect(() => {
    if (!secili) return;
    const kayit = (site.custom ?? []).find((b) => b.name === secili);
    if (!kayit) return;
    let iptal = false;
    void ozelBlokDerle(kayit.source, Object.keys(blocks)).then((r) => {
      if (iptal) return;
      setHatalar(r.ok ? [] : r.hatalar);
      setUyarilar(r.uyarilar);
    });
    return () => {
      iptal = true;
    };
    // Yalnızca blok değişince; yazarken her tuşta derlemiyoruz.
  }, [secili, site.custom]);

  const kaydet = async () => {
    setMesgul(true);
    setMesaj(null);
    try {
      const sonuc = await ozelBlokDerle(kaynak, Object.keys(blocks));
      const ek: OzelSorun[] = [];
      const ad = sonuc.ok ? sonuc.blok.ad : sonuc.ad;
      const eskiAd = secili || undefined;
      if (ad && ad !== eskiAd && liste.some((b) => b.name === ad)) ek.push({ kod: "adCakisiyor", ayrinti: ad });
      if (!eskiAd && liste.length >= OZEL_SINIR.adet) ek.push({ kod: "cokFazla", ayrinti: String(OZEL_SINIR.adet) });
      const tumHatalar = [...(sonuc.ok ? [] : sonuc.hatalar), ...ek];
      setHatalar(tumHatalar);
      setUyarilar(sonuc.uyarilar);
      if (tumHatalar.length || !sonuc.ok) return;
      onSave(kaynak, eskiAd);
      setSecili(sonuc.blok.ad);
      setMesaj(ui(lang, "customSaved", { name: sonuc.blok.ad }));
    } finally {
      setMesgul(false);
    }
  };

  return (
    <aside
      aria-label={ui(lang, "customBlocks")}
      className="kiln-panel flex h-full w-full flex-col overflow-y-auto bg-white"
    >
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-[#ececee] bg-white/95 px-5 py-3.5 backdrop-blur">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#18181b]">{ui(lang, "customBlocks")}</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-2.5 py-1 text-[12px] font-medium text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#18181b]"
        >
          {ui(lang, "close")}
        </button>
      </header>

      <div className={section}>
        <p className="text-[12px] leading-relaxed text-[#5c6672]">{ui(lang, "customPanelIntro")}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={kucukDugme} onClick={() => ac("", baslangicKodu(lang))}>
            {ui(lang, "customNew")}
          </button>
          <button type="button" className={kucukDugme} onClick={() => dosyaRef.current?.click()}>
            {ui(lang, "customOpenFile")}
          </button>
          <input
            ref={dosyaRef}
            type="file"
            accept=".tsx,.jsx,.ts,.js,text/plain"
            className="hidden"
            aria-label={ui(lang, "customOpenFile")}
            onChange={async (e) => {
              const dosya = e.target.files?.[0];
              e.target.value = "";
              if (dosya) ac("", await dosya.text());
            }}
          />
        </div>

        {liste.length ? (
          <ul className="mt-4 flex flex-col gap-1">
            {liste.map((b) => {
              const kullanim = ozelBlokKullanimi(site, b.name) as number;
              return (
                <li
                  key={b.name}
                  className={`flex items-center gap-2 rounded px-2 py-1.5 text-[13px] ${
                    secili === b.name ? "bg-[#eceff2]" : ""
                  }`}
                >
                  <button
                    type="button"
                    className="min-w-0 flex-1 truncate text-left font-mono text-[#18181b] hover:underline"
                    onClick={() => ac(b.name, b.source)}
                  >
                    {b.name}
                  </button>
                  <span className="text-[11px] text-[#8b949e]">
                    {kullanim ? ui(lang, "customUsed", { count: kullanim }) : ui(lang, "customUnused")}
                  </span>
                  <button
                    type="button"
                    className="rounded px-1.5 py-0.5 text-[12px] text-[#a12a2a] hover:bg-[#fbeaea]"
                    onClick={() => {
                      if (!window.confirm(ui(lang, "customDeleteConfirm", { name: b.name, count: kullanim }))) return;
                      onDelete(b.name);
                      if (secili === b.name) ac(null, "");
                    }}
                  >
                    {ui(lang, "customDelete")}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-4 text-[12px] text-[#8b949e]">{ui(lang, "customEmpty")}</p>
        )}
      </div>

      {secili !== null ? (
        <div className={section}>
          <textarea
            aria-label={secili || ui(lang, "customNew")}
            aria-describedby="ozel-kod-sekme"
            value={kaynak}
            spellCheck={false}
            onChange={(e) => {
              setKaynak(e.target.value);
              setMesaj(null);
            }}
            onKeyDown={(e) => {
              /*
                Tab girinti ekliyor; ama klavyeyle gezen biri alana girince
                çıkamıyordu (odak tuzağı). Shift+Tab her zaman, Tab ise
                Esc'ten hemen sonra odağı bir sonraki öğeye taşıyor.
              */
              if (e.key === "Escape") {
                sekmedenCik.current = true;
                return;
              }
              const cik = sekmedenCik.current;
              sekmedenCik.current = false;
              if (e.key !== "Tab" || e.shiftKey || cik) return;
              e.preventDefault();
              const t = e.currentTarget;
              const { selectionStart: a, selectionEnd: b } = t;
              const yeni = `${kaynak.slice(0, a)}  ${kaynak.slice(b)}`;
              setKaynak(yeni);
              requestAnimationFrame(() => t.setSelectionRange(a + 2, a + 2));
            }}
            className="h-[420px] w-full resize-y rounded border border-[#e4e4e7] bg-white p-2 font-mono text-[12px] leading-[1.5] text-[#18181b] outline-none focus:border-[#6366f1] focus:ring-2 focus:ring-[#6366f1]/15"
          />
          <p id="ozel-kod-sekme" className="mt-1 text-[11px] text-[#8b949e]">
            {ui(lang, "customTabHint")}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              disabled={mesgul || !kaynak.trim()}
              onClick={() => void kaydet()}
              className="rounded bg-[#181818] px-3 py-1.5 text-[12px] font-medium text-white disabled:opacity-50"
            >
              {ui(lang, "customSave")}
            </button>
            {mesaj ? (
              <span role="status" className="text-[12px] text-[#1f6f43]">
                {mesaj}
              </span>
            ) : null}
          </div>
          <SorunListesi baslik={ui(lang, "customErrorsTitle")} sorunlar={hatalar} ton="hata" lang={lang} />
          <SorunListesi baslik={ui(lang, "customWarningsTitle")} sorunlar={uyarilar} ton="uyari" lang={lang} />
          <p className="mt-3 text-[11px] leading-snug text-[#8b949e]">{ui(lang, "customHelp")}</p>
        </div>
      ) : null}
    </aside>
  );
}

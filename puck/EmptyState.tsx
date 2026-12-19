import { useGetPuck } from "@puckeditor/core";
import { useDemoYukleyici } from "@/lib/demo-store";
import { ui } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";

/** Demonun kartında görünen fotoğraf (public/demo). */
const DEMO_GORSELI: Record<string, string> = {
  kepenk: "/demo/kepenk-g1.jpg",
  atolye: "/demo/atolye-7.jpg",
  bahce: "/demo/bahce-sonra.jpg",
  mimarlik: "/demo/mimari-7.jpg",
};

const KOK_BOLGE = "root:default-zone";

/**
 * Tuval boşken gösterilen yönlendirme.
 *
 * TUVALİN İÇİNDE duruyor: editör kabuğunda kardeş eleman olarak
 * durduğunda kendi yüksekliğini araç çubuğundan çalıyordu.
 *
 * Tuval 1280 px genişliğinde çizilip ekrana küçültülüyor (çoğu dizüstünde
 * %50–60). Eski metin 12–13 px idi, ekranda ~7 px'e iniyordu; ölçüler
 * artık tuval genişliğine göre (clamp + vw), küçültmeden sonra da okunuyor.
 */
export function EmptyState() {
  const lang = useLang();
  const { yukle, demolar } = useDemoYukleyici();
  const getPuck = useGetPuck();

  /** Başlık + hero: boş sayfanın en olası ilk iki bloğu. */
  const hizliBasla = (tipler: string[]) => {
    const { dispatch, appState } = getPuck();
    let sira = appState.data.content.length;
    for (const tip of tipler) {
      dispatch({ type: "insert", componentType: tip, destinationIndex: sira++, destinationZone: KOK_BOLGE });
    }
  };

  return (
    <div className="flex min-h-[86vh] flex-col items-center justify-center px-[6vw] py-[8vw] text-center font-sans">
      <span className="rounded-full bg-[#eef2ff] px-[1.1em] py-[0.35em] text-[clamp(13px,1.35vw,18px)] font-semibold text-[#4338ca]">
        {ui(lang, "emptyEyebrow")}
      </span>
      <h2 className="mt-[0.6em] max-w-[20ch] text-[clamp(26px,3.6vw,48px)] font-semibold leading-[1.1] tracking-[-0.02em] text-[#18181b]">
        {ui(lang, "emptyTitle")}
      </h2>
      <p className="mt-[0.8em] max-w-[44ch] text-[clamp(15px,1.6vw,21px)] leading-relaxed text-[#52525b]">
        {ui(lang, "emptyBody")}
      </p>

      <div className="mt-[1.6em] flex flex-wrap justify-center gap-[0.6em] text-[clamp(14px,1.45vw,19px)]">
        <button
          type="button"
          onClick={() => hizliBasla(["HeaderSplit", "HeroSplit"])}
          className="rounded-[0.7em] bg-[#18181b] px-[1.2em] py-[0.7em] font-medium text-white hover:bg-[#27272a]"
        >
          {ui(lang, "emptyStartHeader")}
        </button>
        <button
          type="button"
          onClick={() => hizliBasla(["HeroText"])}
          className="rounded-[0.7em] border border-[#e4e4e7] bg-white px-[1.2em] py-[0.7em] font-medium text-[#18181b] hover:bg-[#f4f4f5]"
        >
          {ui(lang, "emptyStartHero")}
        </button>
      </div>

      {/*
        Demo yükleme buradan. Editör eskiden kepenk demosuyla AÇILIYORDU;
        yeni kullanıcı başkasının bitmiş sitesini kendi sayfası sanıyordu.
        Demo artık isteyenin bastığı bir kart.
      */}
      {yukle && demolar.length ? (
        <div className="mt-[3em] w-full max-w-[1000px]">
          <p className="text-[clamp(13px,1.3vw,17px)] font-medium text-[#71717a]">{ui(lang, "emptyDemoLabel")}</p>
          <div className="mt-[1em] grid grid-cols-2 gap-[1.2vw] md:grid-cols-4">
            {demolar.map(({ id, ad }) => (
              <button
                key={id}
                type="button"
                onClick={() => yukle(id)}
                className="group overflow-hidden rounded-[0.9em] border border-[#e4e4e7] bg-white text-left text-[clamp(13px,1.3vw,17px)] transition-shadow hover:shadow-[0_12px_30px_-12px_rgba(24,24,27,0.35)]"
              >
                <span className="block aspect-[4/3] overflow-hidden bg-[#f4f4f5]">
                  {DEMO_GORSELI[id] ? (
                    <img
                      src={DEMO_GORSELI[id]}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  ) : null}
                </span>
                <span className="block px-[0.9em] py-[0.7em] font-medium text-[#18181b]">{ad}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <p className="mt-[2em] max-w-[50ch] text-[clamp(12px,1.2vw,16px)] text-[#a1a1aa]">{ui(lang, "emptyHint")}</p>
    </div>
  );
}

/**
 * Sayfada yalnızca ortak bloklar (üst menü, duyuru, alt bilgi) varken
 * gösterilen kısa not. Yeni sayfa açılınca ortak menü kendiliğinden
 * geldiği için sayfa "boş" sayılmıyor, kullanıcı ne yapacağını
 * göremiyordu.
 */
export function YalnizOrtakBloklar() {
  const lang = useLang();
  return (
    <div className="mx-auto my-[4vw] max-w-[760px] rounded-[1.2em] border-2 border-dashed border-[#d4d4d8] bg-[#fafafa] px-[2em] py-[2.4em] text-center font-sans">
      <p className="text-[clamp(18px,2vw,28px)] font-semibold text-[#18181b]">{ui(lang, "emptyChromeTitle")}</p>
      <p className="mx-auto mt-[0.6em] max-w-[48ch] text-[clamp(14px,1.4vw,19px)] leading-relaxed text-[#52525b]">
        {ui(lang, "emptyChromeBody")}
      </p>
    </div>
  );
}

import { useGetPuck } from "@puckeditor/core";
import { useDemoLoader } from "@/lib/demo-store";
import { ui } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";

/** The photo shown on the demo's card (public/demo). */
const DEMO_IMAGES: Record<string, string> = {
  kepenk: "/demo/kepenk-g1.jpg",
  atolye: "/demo/atolye-7.jpg",
  bahce: "/demo/bahce-sonra.jpg",
  mimarlik: "/demo/mimari-7.jpg",
};

const ROOT_ZONE = "root:default-zone";

/**
 * The guidance shown while the canvas is empty.
 *
 * It sits INSIDE THE CANVAS: as a sibling element in the editor shell it
 * stole its own height from the toolbar.
 *
 * The canvas is drawn 1280 px wide and scaled down to the screen (50–60%
 * on most laptops). The old text was 12–13 px and came down to ~7 px on
 * screen; sizes now follow the canvas width (clamp + vw), so it stays
 * readable after scaling.
 */
export function EmptyState() {
  const lang = useLang();
  const { load, demos } = useDemoLoader();
  const getPuck = useGetPuck();

  /** Header + hero: the two most likely first blocks of an empty page. */
  const quickStart = (types: string[]) => {
    const { dispatch, appState } = getPuck();
    let order = appState.data.content.length;
    for (const type of types) {
      dispatch({ type: "insert", componentType: type, destinationIndex: order++, destinationZone: ROOT_ZONE });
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
          onClick={() => quickStart(["HeaderSplit", "HeroSplit"])}
          className="rounded-[0.7em] bg-[#18181b] px-[1.2em] py-[0.7em] font-medium text-white hover:bg-[#27272a]"
        >
          {ui(lang, "emptyStartHeader")}
        </button>
        <button
          type="button"
          onClick={() => quickStart(["HeroText"])}
          className="rounded-[0.7em] border border-[#e4e4e7] bg-white px-[1.2em] py-[0.7em] font-medium text-[#18181b] hover:bg-[#f4f4f5]"
        >
          {ui(lang, "emptyStartHero")}
        </button>
      </div>

      {/*
        Demo loading happens here. The editor used to OPEN with the kepenk demo;
        a new user took someone else's finished site for their own page. The
        demo is now a card you press if you want it.
        */}
      {load && demos.length ? (
        <div className="mt-[3em] w-full max-w-[1000px]">
          <p className="text-[clamp(13px,1.3vw,17px)] font-medium text-[#71717a]">{ui(lang, "emptyDemoLabel")}</p>
          <div className="mt-[1em] grid grid-cols-2 gap-[1.2vw] md:grid-cols-4">
            {demos.map(({ id, name }) => (
              <button
                key={id}
                type="button"
                onClick={() => load(id)}
                className="group overflow-hidden rounded-[0.9em] border border-[#e4e4e7] bg-white text-left text-[clamp(13px,1.3vw,17px)] transition-shadow hover:shadow-[0_12px_30px_-12px_rgba(24,24,27,0.35)]"
              >
                <span className="block aspect-[4/3] overflow-hidden bg-[#f4f4f5]">
                  {DEMO_IMAGES[id] ? (
                    <img
                      src={DEMO_IMAGES[id]}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  ) : null}
                </span>
                <span className="block px-[0.9em] py-[0.7em] font-medium text-[#18181b]">{name}</span>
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
 * A short note shown when the page has only shared blocks (top menu,
 * announcement, footer). Since the shared menu arrives by itself when a
 * new page is opened, the page did not count as "empty" and the user
 * could not see what to do.
 */
export function SharedOnlyBlocks() {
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

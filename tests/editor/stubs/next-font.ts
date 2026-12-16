/** next/font/google yerine: her yükleyici sabit bir sınıf ve değişken döndürüyor. */
type Yukleyici = (opts?: { variable?: string }) => { className: string; variable: string; style: { fontFamily: string } };

const yukleyici: Yukleyici = (opts) => ({
  className: "font-test",
  variable: opts?.variable?.replace(/^--/, "font-") ?? "font-test",
  style: { fontFamily: "sans-serif" },
});

export const DM_Sans = yukleyici;
export const Figtree = yukleyici;
export const Inter = yukleyici;
export const Lora = yukleyici;
export const Manrope = yukleyici;
export const Playfair_Display = yukleyici;
export const Source_Serif_4 = yukleyici;
export const Space_Grotesk = yukleyici;

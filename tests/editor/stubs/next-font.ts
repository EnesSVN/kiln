/** Stands in for next/font/google: every loader returns a fixed class and variable. */
type Loader = (opts?: { variable?: string }) => { className: string; variable: string; style: { fontFamily: string } };

const loader: Loader = (opts) => ({
  className: "font-test",
  variable: opts?.variable?.replace(/^--/, "font-") ?? "font-test",
  style: { fontFamily: "sans-serif" },
});

export const DM_Sans = loader;
export const Figtree = loader;
export const Inter = loader;
export const Lora = loader;
export const Manrope = loader;
export const Playfair_Display = loader;
export const Source_Serif_4 = loader;
export const Space_Grotesk = loader;

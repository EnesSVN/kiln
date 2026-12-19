import { SCALE, STEPS, nearestStep } from "./scale.mjs";
import type { Responsive } from "./types";

/**
 * Snaps an off-scale value to the nearest step and warns in development.
 * In production there is no warning; the behaviour is the same.
 */
function step(v: number, prefix: string): string {
  const nearest = nearestStep(v);
  if (nearest !== v && process.env.NODE_ENV !== "production") {
    console.warn(
      `[resp] "${prefix}" için ölçek dışı değer: ${v} → ${nearest} olarak yuvarlandı. ` +
        `İzin verilen basamaklar: ${STEPS.join(", ")}`,
    );
  }
  return SCALE[nearest];
}

/**
 * resp() — the heart of the system.
 *
 * Content does not use media queries; it uses {base, md, lg}. This turns
 * that into Tailwind classes.
 *
 * The scale is FIXED. An arbitrary value would produce `p-[37px]`; since
 * that class never appears in a source file, Tailwind would not generate
 * it. That is why values off the scale snap to the nearest step.
 *
 * These classes are built at runtime from JSON, so Tailwind's scanner
 * cannot see them — the `@source inline(...)` line in app/globals.css
 * safelists them. If you use a new prefix, add it there too.
 */
export function resp(
  v: Responsive<number> | undefined,
  prefix: string,
): string {
  if (v === undefined || v === null) return "";
  if (typeof v === "number") return `${prefix}-${step(v, prefix)}`;

  return [
    v.base !== undefined && `${prefix}-${step(v.base, prefix)}`,
    v.md !== undefined && `md:${prefix}-${step(v.md, prefix)}`,
    v.lg !== undefined && `lg:${prefix}-${step(v.lg, prefix)}`,
  ]
    .filter(Boolean)
    .join(" ");
}

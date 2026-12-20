import { btnPrimary, btnSecondary } from "@/lib/styles";

/* A link with an empty address is NOT rendered. Clicking href="" reloads
   the page: visitors pressed a dead button and thought nothing happened.
   If there is a label but no address, the link is left out entirely. */

export type ButtonProps = {
  label: string;
  href: string;
  /** The filled main button or the quieter outlined one. Filled if not set. */
  variant?: "primary" | "secondary";
};

/** Button — a single link styled as a button, for inside a column. */
export function Button({ label, href, variant = "primary" }: ButtonProps) {
  if (!label || !href) return null;
  return (
    <div>
      <a href={href} className={variant === "secondary" ? btnSecondary : btnPrimary}>
        {label}
      </a>
    </div>
  );
}

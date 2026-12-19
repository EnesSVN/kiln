import type { Animation } from "./types";

/**
 * Animation wrapper. A SERVER COMPONENT — NO "use client", no hooks.
 *
 * The visibility trigger lives in an inline script at the end of <body>
 * (see layout · REVEAL_BOOTSTRAP). Why there:
 *
 * This used to be a client component that set up IntersectionObserver in
 * useEffect. Blocks above the fold stayed at opacity:0 until hydration and
 * LCP was tied to hydration time — measured in Lighthouse: LCP 5.3 s,
 * render delay 4.9 s. The inline script runs as soon as the HTML is
 * parsed, so content does not wait for React.
 *
 * Result: ZERO client components because of animation.
 */
export function Reveal({
  anim,
  children,
  className,
}: {
  anim?: Animation;
  children: React.ReactNode;
  className?: string;
}) {
  // No animation, no extra DOM node.
  if (!anim || anim.type === "none") {
    return className ? <div className={className}>{children}</div> : <>{children}</>;
  }

  return (
    <div
      // The visibility script adds data-visible and data-observed before
      // hydration; this keeps React from counting that as a mismatch.
      suppressHydrationWarning
      className={className}
      data-anim={anim.type}
      data-trigger={anim.trigger}
      data-once={anim.once ? "true" : "false"}
      style={
        {
          "--d": `${anim.duration}ms`,
          "--delay": `${anim.delay}ms`,
        } as React.CSSProperties
      }
    >
      {children}
    </div>
  );
}

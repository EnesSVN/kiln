import { useSyncExternalStore } from "react";
import { allNodes } from "./pages";
import type { Site } from "./types";

/**
 * Playing the animation once on the canvas.
 *
 * Normally animation is OFF on the canvas (see puck/config.tsx): the
 * iframe does not scroll, so IntersectionObserver did not fire and the
 * blocks stayed invisible.
 *
 * Playback is done with CSS, not JS — we don't try to set up Reveal's
 * observer again (it may already be disconnected with once:true):
 *
 *   arm  : hide everything without a transition (instant reset)
 *   run  : remove the hiding -> CSS transitions run with their own --delay
 *   off  : back to normal, the canvas can be edited again
 */
export type ReplayState = "off" | "arm" | "run";

let state: ReplayState = "off";
const listeners = new Set<() => void>();
let timers: ReturnType<typeof setTimeout>[] = [];

function set(next: ReplayState): void {
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const snapshot = () => state;

export function useReplayState(): ReplayState {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** The longest animation on the site — so we know how long playback takes. */
function longestMs(site: Site | null): number {
  if (!site) return 1500;

  let longest = 0;
  // Whichever page is open on the canvas, the longest one is enough; more does no harm.
  for (const node of allNodes(site)) {
    const anim = node.props?.animation as
      | { duration?: number; delay?: number; stagger?: number; splitBy?: string }
      | undefined;
    if (!anim) continue;

    const parts = anim.splitBy && anim.splitBy !== "none" ? 24 : 1;
    const stagger = anim.splitBy && anim.splitBy !== "none" ? (anim.stagger ?? 0) : 0;
    longest = Math.max(
      longest,
      (anim.delay ?? 0) + (parts - 1) * stagger + (anim.duration ?? 500),
    );
  }
  return Math.min(8000, longest + 600);
}

export function playAnimations(site: Site | null): void {
  for (const t of timers) clearTimeout(t);
  timers = [];

  set("arm");
  // Two frames: let the browser paint the hidden state, then start the transition.
  timers.push(setTimeout(() => set("run"), 80));
  timers.push(setTimeout(() => set("off"), 80 + longestMs(site)));
}

import { useSyncExternalStore } from "react";
import type { Tokens } from "./types";

/**
 * The live theme the canvas reads.
 *
 * Why a separate store: if we embedded the tokens in Puck's `config` prop,
 * every colour change would need a new config object, with the risk of
 * racing Puck against its own state. With the store, the config is set up
 * once and the canvas reacts to token changes through its own
 * subscription.
 *
 * Editor only. Content is not kept here — that is in Puck.
 */
let current: Tokens | null = null;
const listeners = new Set<() => void>();

export function setThemeTokens(tokens: Tokens): void {
  current = tokens;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const snapshot = () => current;

export function useThemeTokens(): Tokens | null {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

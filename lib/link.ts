import type { Link } from "./types";

/**
 * The links to show on the page: those with both an address and a label.
 * A link with an empty label is read out as a nameless "link" by screen
 * readers and cannot be seen either (an empty <a>); one with an empty
 * address goes nowhere.
 */
export function visibleLinks(links: Link[] | undefined): Link[] {
  return (links ?? []).filter((l) => l.href?.trim() && l.label?.trim());
}

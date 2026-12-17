import type { Link } from "./types";

/**
 * Sayfada gösterilecek bağlantılar: adresi de etiketi de dolu olanlar.
 * Etiketi boş bağlantı ekran okuyucuda adsız "bağlantı" diye okunuyor ve
 * gözle de görünmüyor (içi boş bir <a>); adresi boş olan hiçbir yere gitmiyor.
 */
export function gorunenBaglantilar(links: Link[] | undefined): Link[] {
  return (links ?? []).filter((l) => l.href?.trim() && l.label?.trim());
}

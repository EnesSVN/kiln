/**
 * Satır içi betik basan bloklar: üç başlık (mobil menü), geri sayım ve
 * önce/sonra sürgüsü. İstemcide çizilen yerlerde (editör tuvali, canlı
 * önizleme) bu betikler çalışmıyor, React yalnızca "script tag" uyarısı
 * veriyordu; bu bloklara istemciCizimi geçilip betik hiç basılmıyor.
 */
export function istemciBetikli(tip: string): boolean {
  return tip.startsWith("Header") || tip === "Countdown" || tip === "BeforeAfter";
}

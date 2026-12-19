/**
 * Satır içi betik basan bloklar: üç başlık (mobil menü), geri sayım ve
 * önce/sonra sürgüsü. İstemcide çizilen yerlerde (editör tuvali, canlı
 * önizleme) bu betikler çalışmıyor, React yalnızca "script tag" uyarısı
 * veriyordu; bu bloklara istemciCizimi geçilip betik hiç basılmıyor.
 */
export function hasClientScript(type: string): boolean {
  return type.startsWith("Header") || type === "Countdown" || type === "BeforeAfter";
}

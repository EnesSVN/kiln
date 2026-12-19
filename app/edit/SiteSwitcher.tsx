import { useState } from "react";
import { ui } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { listSites } from "@/lib/storage";
import { ArtiIkon, AsagiOkIkon, CopIkon, KalemIkon, KilnLogo, TikIkon, YukleIkon } from "./ikonlar";
import { Menu, MenuAyrac, MenuBaslik, MenuOgesi } from "./Menu";

/**
 * Site seçici: Kiln işareti + açık sitenin adı. Menüde kayıtlı siteler,
 * yeniden adlandırma, dosyadan açma ve yeni site var.
 *
 * Yeniden adlandırma sayfa BAŞLIĞINI değiştirir (meta.title) — listede
 * görünen ad zaten o. İndirilen zip'in adı da başlıktan türüyor.
 *
 * Menü gövdeye portal ile çiziliyor (Menu.tsx): eskiden üst çubuğun
 * `overflow: auto` kabuğunda kesiliyor, yalnızca ilk kayıt görünüyordu.
 */
export function SiteSwitcher({
  currentId,
  currentTitle,
  onOpen,
  onCreate,
  onRename,
  onDelete,
  onUpload,
}: {
  currentId: string;
  currentTitle: string;
  onOpen: (id: string) => void;
  onCreate: () => void;
  onRename: (title: string) => void;
  /** Siteyi siler; açık siteyse başkasına geçer. Silinemediyse false. */
  onDelete: (id: string) => boolean;
  /** JSON ya da zip dosyası seçtirir. */
  onUpload: () => void;
}) {
  const lang = useLang();
  const [liste, setListe] = useState<{ id: string; title: string }[]>([]);
  const ad = currentTitle || ui(lang, "siteUntitled");

  return (
    <span
      className="contents"
      // Liste her açılışta tazeleniyor: başka sekmede eklenen site de görünsün.
      onPointerDownCapture={() => setListe(listSites())}
      onKeyDownCapture={(e) => {
        if (e.key === "Enter" || e.key === " ") setListe(listSites());
      }}
      onClickCapture={() => setListe(listSites())}
    >
      <Menu
        etiket={ui(lang, "sites")}
        baslik={ui(lang, "sitesTitle")}
        hizala="sol"
        genislik={300}
        tetikSinifi="group flex h-9 min-w-0 max-w-[240px] shrink items-center gap-2 rounded-lg pl-1 pr-2 text-left outline-none hover:bg-[#f4f4f5] focus-visible:ring-2 focus-visible:ring-[#6366f1]"
        tetik={
          <>
            <span className="shrink-0">
              <KilnLogo />
            </span>
            <span className="hidden min-w-0 truncate text-[13px] font-semibold text-[#18181b] sm:inline">{ad}</span>
            <AsagiOkIkon boyut={14} className="shrink-0 text-[#a1a1aa] group-hover:text-[#52525b]" />
          </>
        }
      >
        {(kapat) => (
          <>
            <MenuBaslik>{ui(lang, "sitesSaved", { count: liste.length })}</MenuBaslik>
            <ul className="max-h-[300px] overflow-y-auto">
              {liste.map((s) => {
                const baslik = s.title || ui(lang, "siteUntitled");
                const acik = s.id === currentId;
                return (
                  <li key={s.id} className="group/oge flex items-center gap-1">
                    <button
                      type="button"
                      role="menuitem"
                      aria-current={acik ? "true" : undefined}
                      className={`flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 py-2 text-left outline-none hover:bg-[#f4f4f5] focus-visible:bg-[#f4f4f5] ${
                        acik ? "font-semibold text-[#18181b]" : "text-[#3f3f46]"
                      }`}
                      onClick={() => {
                        if (!acik) onOpen(s.id);
                        kapat();
                      }}
                    >
                      <span className="flex w-4 shrink-0 text-[#4f46e5]" aria-hidden="true">
                        {acik ? <TikIkon boyut={15} /> : null}
                      </span>
                      <span className="min-w-0 truncate">{baslik}</span>
                    </button>
                    <button
                      type="button"
                      className="shrink-0 rounded-md p-1.5 text-[#a1a1aa] outline-none hover:bg-[#fef3f2] hover:text-[#b42318] focus-visible:bg-[#fef3f2] focus-visible:text-[#b42318]"
                      aria-label={ui(lang, "siteDelete", { title: baslik })}
                      title={ui(lang, "siteDelete", { title: baslik })}
                      onClick={() => {
                        if (!window.confirm(ui(lang, "siteDeleteConfirm", { title: baslik }))) return;
                        // Silinemediyse (depo yazılamıyor) site yerinde: geçiş yok,
                        // hata bildirimini onDelete gösteriyor.
                        const silindi = onDelete(s.id);
                        setListe(listSites());
                        if (!silindi || acik) kapat();
                      }}
                    >
                      <CopIkon boyut={14} />
                    </button>
                  </li>
                );
              })}
            </ul>
            <MenuAyrac />
            <MenuOgesi
              simge={<KalemIkon />}
              onClick={() => {
                kapat();
                const yeni = window.prompt(ui(lang, "siteRenamePrompt"), currentTitle);
                if (yeni && yeni.trim()) onRename(yeni.trim());
              }}
            >
              {ui(lang, "siteRename")}
            </MenuOgesi>
            <MenuOgesi
              simge={<YukleIkon />}
              onClick={() => {
                kapat();
                onUpload();
              }}
            >
              {ui(lang, "uploadJson")}
            </MenuOgesi>
            <MenuOgesi
              simge={<ArtiIkon />}
              onClick={() => {
                kapat();
                onCreate();
              }}
            >
              {ui(lang, "siteNew")}
            </MenuOgesi>
          </>
        )}
      </Menu>
    </span>
  );
}

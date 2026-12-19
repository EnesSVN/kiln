import { useState } from "react";
import { ui } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { listSites } from "@/lib/storage";
import { PlusIcon, ArrowDownIcon, TrashIcon, PencilIcon, KilnLogo, CheckIcon, UploadIcon } from "./ikonlar";
import { Menu, MenuSeparator, MenuHeading, MenuItem } from "./Menu";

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
  const [list, setList] = useState<{ id: string; title: string }[]>([]);
  const name = currentTitle || ui(lang, "siteUntitled");

  return (
    <span
      className="contents"
      // Liste her açılışta tazeleniyor: başka sekmede eklenen site de görünsün.
      onPointerDownCapture={() => setList(listSites())}
      onKeyDownCapture={(e) => {
        if (e.key === "Enter" || e.key === " ") setList(listSites());
      }}
      onClickCapture={() => setList(listSites())}
    >
      <Menu
        label={ui(lang, "sites")}
        title={ui(lang, "sitesTitle")}
        align="left"
        width={300}
        triggerClassName="group flex h-9 min-w-0 max-w-[240px] shrink items-center gap-2 rounded-lg pl-1 pr-2 text-left outline-none hover:bg-[#f4f4f5] focus-visible:ring-2 focus-visible:ring-[#6366f1]"
        trigger={
          <>
            <span className="shrink-0">
              <KilnLogo />
            </span>
            <span className="hidden min-w-0 truncate text-[13px] font-semibold text-[#18181b] sm:inline">{name}</span>
            <ArrowDownIcon size={14} className="shrink-0 text-[#a1a1aa] group-hover:text-[#52525b]" />
          </>
        }
      >
        {(close) => (
          <>
            <MenuHeading>{ui(lang, "sitesSaved", { count: list.length })}</MenuHeading>
            <ul className="max-h-[300px] overflow-y-auto">
              {list.map((s) => {
                const title = s.title || ui(lang, "siteUntitled");
                const open = s.id === currentId;
                return (
                  <li key={s.id} className="group/oge flex items-center gap-1">
                    <button
                      type="button"
                      role="menuitem"
                      aria-current={open ? "true" : undefined}
                      className={`flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 py-2 text-left outline-none hover:bg-[#f4f4f5] focus-visible:bg-[#f4f4f5] ${
                        open ? "font-semibold text-[#18181b]" : "text-[#3f3f46]"
                      }`}
                      onClick={() => {
                        if (!open) onOpen(s.id);
                        close();
                      }}
                    >
                      <span className="flex w-4 shrink-0 text-[#4f46e5]" aria-hidden="true">
                        {open ? <CheckIcon size={15} /> : null}
                      </span>
                      <span className="min-w-0 truncate">{title}</span>
                    </button>
                    <button
                      type="button"
                      className="shrink-0 rounded-md p-1.5 text-[#a1a1aa] outline-none hover:bg-[#fef3f2] hover:text-[#b42318] focus-visible:bg-[#fef3f2] focus-visible:text-[#b42318]"
                      aria-label={ui(lang, "siteDelete", { title: title })}
                      title={ui(lang, "siteDelete", { title: title })}
                      onClick={() => {
                        if (!window.confirm(ui(lang, "siteDeleteConfirm", { title: title }))) return;
                        // Silinemediyse (depo yazılamıyor) site yerinde: geçiş yok,
                        // hata bildirimini onDelete gösteriyor.
                        const removed = onDelete(s.id);
                        setList(listSites());
                        if (!removed || open) close();
                      }}
                    >
                      <TrashIcon size={14} />
                    </button>
                  </li>
                );
              })}
            </ul>
            <MenuSeparator />
            <MenuItem
              icon={<PencilIcon />}
              onClick={() => {
                close();
                const updated = window.prompt(ui(lang, "siteRenamePrompt"), currentTitle);
                if (updated && updated.trim()) onRename(updated.trim());
              }}
            >
              {ui(lang, "siteRename")}
            </MenuItem>
            <MenuItem
              icon={<UploadIcon />}
              onClick={() => {
                close();
                onUpload();
              }}
            >
              {ui(lang, "uploadJson")}
            </MenuItem>
            <MenuItem
              icon={<PlusIcon />}
              onClick={() => {
                close();
                onCreate();
              }}
            >
              {ui(lang, "siteNew")}
            </MenuItem>
          </>
        )}
      </Menu>
    </span>
  );
}

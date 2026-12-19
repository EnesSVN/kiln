import type { Viewports } from "@puckeditor/core";
import workshopJson from "@/data/demos/atolye.json";
import gardenJson from "@/data/demos/bahce.json";
import kepenkJson from "@/data/demos/kepenk.json";
import mimarlikJson from "@/data/demos/mimarlik.json";
import { type Lang, ui } from "@/lib/i18n";
import { PRESETS } from "@/lib/presets";
import type { Site } from "@/lib/types";
import type { NoticeKind } from "./Notice";
import { newId } from "@/lib/kimlik";
import { truncateSlug } from "@/lib/pages-core.mjs";

/**
 * Editör sayfasının paylaşılan parçaları. Sayfa ve kancaları (hooks/) bunları
 * kullanıyor; davranış yok, yalnızca sabitler ve saf yardımcılar.
 */

export const SAVE_DEBOUNCE_MS = 500;

/** Üst çubuktaki şerit — alert() yerine: hata görünür ve kopyalanabilir kalır. */
export type NoticeState = {
  kind: NoticeKind;
  title: string;
  detail?: string;
  action?: { label: string; onClick: () => void };
  /** `action`'dan sonra gelen ikincil eylemler (ör. "Onar ve aç" yanında indir). */
  actions?: { label: string; onClick: () => void }[];
  /**
   * Kullanıcı kapatana ya da daha yeni bir HATA gelene kadar kalır; bilgi
   * iletisi bunun yerine geçmez. Tek bildirim yuvası vardı: "Kaydedilmedi"
   * şeridini hemen ardından gelen "Yüklendi" siliyordu.
   */
  persistent?: boolean;
} | null;

/** Değer ya da önceki şeride bakan güncelleyici (yalnızca kendi şeridini kaldırmak için). */
export type SetNotice = (n: NoticeState | ((prev: NoticeState) => NoticeState)) => void;

/**
 * Bildirim yuvasına yazma kuralı: kalıcı hata şeridi bir bilgi iletisiyle
 * ezilmiyor; kapatmak (null) ve yeni bir hata her zaman geçiyor.
 */
export function pickNotice(prev: NoticeState, updated: NoticeState): NoticeState {
  if (updated?.kind === "info" && prev?.kind === "error" && prev.persistent) return prev;
  return updated;
}

export const VIEWPORTS: Viewports = [
  { width: 375, height: "auto", label: "375", icon: "Smartphone" },
  { width: 768, height: "auto", label: "768", icon: "Tablet" },
  { width: 1280, height: "auto", label: "1280", icon: "Monitor" },
];

/**
 * Puck varsayılan olarak listedeki İLK viewport'u seçiyor; liste küçükten
 * büyüğe sıralı olduğu için editör mobilde açılıyordu. Başlangıcı masaüstüne
 * sabitliyoruz, sıralama bozulmasın.
 */
export const INITIAL_UI = {
  viewports: {
    current: { width: 1280, height: "auto" as const },
    controlsVisible: true,
    options: VIEWPORTS,
  },
};

/**
 * Editör açılırken tuvalin genişliği. Telefonda 1280'lik tuval ekrana
 * %28'e küçülüyor, okunmuyordu: dar ekranda tuval de telefon genişliğinde
 * açılıyor.
 */
export function initialLayout(screenWidth: number) {
  if (screenWidth >= 768) return INITIAL_UI;
  return {
    ...INITIAL_UI,
    viewports: { ...INITIAL_UI.viewports, current: { width: 375, height: "auto" as const } },
  };
}

export const buttonClass =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#e4e4e7] bg-white px-3 py-1.5 text-[13px] font-medium text-[#18181b] transition-colors hover:border-[#d4d4d8] hover:bg-[#fafafa] disabled:opacity-50";

export const primaryButtonClass =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#18181b] bg-[#18181b] px-3 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-[#27272a] disabled:opacity-50";

/**
 * zod hatasını okunur hale getirir.
 * Ham `error.message` bir JSON dökümü — kullanıcıya gösterilecek şey değil.
 */
export function errorMessage(err: unknown): string {
  const issues = (
    err as { issues?: { path: (string | number)[]; message: string }[] }
  ).issues;
  if (Array.isArray(issues)) {
    return issues
      .slice(0, 4)
      .map((i) => `${i.path.join(".") || "(kök)"}: ${i.message}`)
      .join(" · ");
  }
  return err instanceof Error ? err.message : String(err);
}

/** JSON dosyasının adı; zip'le aynı kural (lib/pages-core.mjs). */
export function fileName(title: string): string {
  return `${truncateSlug(title, 60) || "site"}.json`;
}

/**
 * Demolar istemci paketinde: editör bir sunucu bileşeni değil ve
 * lib/demos.ts node:fs kullanıyor. Yalnızca studio'ya giriyor, indirilen
 * repoya değil.
 */
export const DEMOS: Record<string, unknown> = {
  kepenk: kepenkJson,
  atolye: workshopJson,
  bahce: gardenJson,
  mimarlik: mimarlikJson,
};

/**
 * Depo boşken açılan site — BOŞ, demo değil.
 *
 * Kepenk demosu açılıyordu: yeni kullanıcının ilk gördüğü ekran, İstanbul'da
 * bir kepenkçinin bitmiş Türkçe sitesiydi. Kendi sitesi sandığı için üstüne
 * yazıyor, "Siteler" menüsü aynı anda "0 kayıt" diyordu. Demolar artık boş
 * tuvaldeki düğmelerden yükleniyor.
 */
export function emptySite(lang: Lang): Site {
  return {
    id: newId(),
    version: 2,
    meta: { title: ui(lang, "siteNewTitle"), description: "", lang },
    tokens: PRESETS[0].tokens,
    pages: [{ slug: "", title: ui(lang, "pageHome"), nodes: [] }],
  };
}

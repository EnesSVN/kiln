import { bt } from "./block-text";
import { gorunenBaglantilar } from "./link";
import { LogoIcerik, type LogoProps } from "./Logo";
import { btnPrimary, logoLink, navLink } from "./styles";
import type { Link } from "./types";

/* Adresi boş bağlantı BASILMAZ. href="" tıklanınca sayfayı yeniden
   yüklüyor: kullanıcı ölü bir düğmeye basıp hiçbir şey olmadığını
   sanıyordu. Etiket varsa ama adres yoksa bağlantı hiç çıkmıyor. */

/**
 * Mobil menü — üç başlık bloğunun ORTAK parçası. JavaScript gerektirmez.
 *
 * Neden :target?
 * Menüyü JS'siz açmanın iki yolu var: gizli checkbox + label, ya da :target.
 * Checkbox adres çubuğunu kirletmez ve geçmişe girmez — orada daha temiz.
 * Ama menüdeki bir bağlantıya tıklandığında checkbox işaretli kalır: sayfa
 * bölüme gider, tam ekran menü ÜSTTE durmaya devam eder. Kullanıcı gittiği
 * yeri göremez. Bunu JS'siz kapatmanın yolu yok (`:has(:target)` ile
 * denendiğinde menü bir daha hiç açılamıyor, çünkü çapa kalıcı olarak
 * hedefte kalıyor).
 *
 * :target'ta ise "bölüme git" ile "menüyü kapat" AYNI durum değişikliği:
 * çapaya tıklamak hedefi menüden bölüme taşır, menü kendiliğinden kapanır.
 * Gereksinim tam olarak bu olduğu için :target korundu.
 *
 * :target'ın iki gerçek kusuru vardı, ikisi de burada kapatıldı:
 *
 * 1. Kapatma düğmesi href="#" idi. Boş fragment "belgenin başı" demek:
 *    menü kapanıyor ama sayfa da en üste zıplıyordu (1500px'ten 0'a).
 *    Artık kalıcı olarak gizli bir elemana işaret ediyor — hedef VAR
 *    (ölü bağlantı değil) ama görünmediği için tarayıcı ona kaydırmıyor.
 *
 * 2. Panel <Reveal> sarmalayıcısının içindeydi. Sarmalayıcı animasyon
 *    boyunca opacity/transform taşıyor, bu da yığın bağlamı yaratıp
 *    position:fixed panelin z-50'sini kendi kutusuna hapsediyordu: menü
 *    açıkken arkadaki içerik üstte kalıyordu. Panel artık Reveal'ın
 *    DIŞINDA, doğrudan <header> altında.
 *
 * Erişilebilirlik: menü JS'siz de açılıp kapanıyor. JS varsa küçük bir
 * satır içi script (MENU_SCRIPT) üstüne ekliyor: açık/kapalı durumunu
 * (aria-expanded) bildiriyor, odağı kapatma düğmesine taşıyor ve panelin
 * içinde tutuyor, Escape ile kapatıyor, kapanınca odağı menü düğmesine
 * geri veriyor.
 */

/**
 * Sayfa başına bir kez çalışır (birden çok başlık olsa da). Olay dinleyicileri
 * belgede: menü bağlantıları data-kiln-menu-ac / data-kiln-menu-kapat ile
 * işaretli. Menüden bir bölüme gidilince odak geri alınmıyor, tarayıcı
 * bölüme götürüyor.
 */
export const MENU_SCRIPT = `(function(){
if(window.__kilnMenu)return;window.__kilnMenu=1;
var d=document,son=null;
function panel(){var h=location.hash.slice(1);try{h=decodeURIComponent(h)}catch(e){}
var p=h&&d.getElementById(h);return p&&p.classList.contains("kiln-menu")?p:null}
function guncelle(){var p=panel();
d.querySelectorAll("[data-kiln-menu-ac]").forEach(function(a){a.setAttribute("aria-expanded",p&&a.getAttribute("aria-controls")===p.id?"true":"false")});
if(p){var k=p.querySelector("[data-kiln-menu-kapat]");if(k)k.focus()}
else if(son&&/-kapali$/.test(location.hash))son.focus();
if(!p)son=null}
d.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("[data-kiln-menu-ac]");if(a)son=a});
addEventListener("hashchange",guncelle);
d.addEventListener("keydown",function(e){var p=panel();if(!p)return;
if(e.key==="Escape"){var k=p.querySelector("[data-kiln-menu-kapat]");if(k){e.preventDefault();k.click()}return}
if(e.key!=="Tab")return;
var f=p.querySelectorAll("a[href],button:not([disabled])");if(!f.length)return;
var ilk=f[0],sonEl=f[f.length-1],a=d.activeElement;
if(!p.contains(a)){e.preventDefault();(e.shiftKey?sonEl:ilk).focus()}
else if(e.shiftKey&&a===ilk){e.preventDefault();sonEl.focus()}
else if(!e.shiftKey&&a===sonEl){e.preventDefault();ilk.focus()}});
if(d.readyState==="loading")d.addEventListener("DOMContentLoaded",guncelle);else guncelle();
})();`;

/** Tetik, panel ve kapatma hedefi aynı kimlik ailesini kullanır. */
export function menuIds(blockId: string | undefined) {
  const base = `kiln-menu-${blockId ?? "header"}`;
  return { panel: base, kapali: `${base}-kapali` };
}

const ikonDugme =
  "inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius)] border border-[var(--c-border)] text-[color:var(--c-fg)]";

/** Hamburger — üç başlıkta da aynı yerde, aynı görünümde. */
export function MenuTrigger({ panelId, lang }: { panelId: string; lang?: string }) {
  return (
    <a
      href={`#${panelId}`}
      // MENU_SCRIPT aria-expanded'ı hidrasyondan önce yazıyor; uyuşmazlık beklenen.
      suppressHydrationWarning
      aria-label={bt(lang, "openMenu")}
      aria-controls={panelId}
      data-kiln-menu-ac=""
      className={`${ikonDugme} lg:hidden`}
    >
      <svg
        className="h-5 w-5"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        aria-hidden="true"
      >
        <path d="M3 6h14M3 10h14M3 14h14" strokeLinecap="round" />
      </svg>
    </a>
  );
}

/**
 * Tam ekran panel. <header>'ın doğrudan çocuğu olarak, <Reveal> DIŞINDA
 * render edilmeli — yukarıdaki 2. maddeye bakın.
 */
export function MenuPanel({
  ids,
  logo,
  logoGorsel,
  links,
  cta,
  lang,
  betik = true,
}: {
  ids: { panel: string; kapali: string };
  logo: string;
  /** Logo görseli (lib/Logo.tsx); yoksa yalnızca yazı. */
  logoGorsel?: Omit<LogoProps, "logo">;
  links: Link[];
  cta?: Link;
  /** Sitenin dili — sabit metinler buradan (lib/block-text.ts). */
  lang?: string;
  /**
   * Satır içi betik basılsın mı. İstemcide çizilen yerlerde (editör tuvali)
   * React betiği hiç çalıştırmıyor, yalnızca uyarı veriyordu.
   */
  betik?: boolean;
}) {
  return (
    <div className="lg:hidden">
      {/*
        Kapatma hedefi. Kalıcı olarak gizli: tarayıcı görünmeyen bir elemana
        kaydırmadığı için menü kapanırken sayfa yerinde kalıyor. Boş fragment
        (href="#") kullanılsaydı sayfa en üste zıplardı.
      */}
      <span id={ids.kapali} className="hidden" aria-hidden="true" />

      <div
        id={ids.panel}
        role="dialog"
        aria-modal="true"
        aria-label={bt(lang, "mobileMenu")}
        className="kiln-menu fixed inset-0 z-50 hidden flex-col overflow-y-auto bg-[var(--c-bg)] p-[var(--pad-band)] target:flex"
      >
        <div className="flex items-center justify-between gap-[var(--space)]">
          <span className={logoLink}>
            <LogoIcerik logo={logo} {...logoGorsel} />
          </span>
          <a
            href={`#${ids.kapali}`}
            aria-label={bt(lang, "closeMenu")}
            data-kiln-menu-kapat=""
            className={ikonDugme}
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
            </svg>
          </a>
        </div>

        <nav
          aria-label={bt(lang, "mobileMenu")}
          className="flex flex-col gap-[var(--space)] pt-[var(--space-lg)]"
        >
          <ul className="flex flex-col gap-[var(--space)]">
            {gorunenBaglantilar(links).map((link) => (
              <li key={link.href + link.label}>
                <a href={link.href} className={navLink}>
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
          {cta?.label && cta.href ? (
            <a href={cta.href} className={`${btnPrimary} mt-[var(--space)] self-start`}>
              {cta.label}
            </a>
          ) : null}
        </nav>
      </div>
      {betik ? <script dangerouslySetInnerHTML={{ __html: MENU_SCRIPT }} /> : null}
    </div>
  );
}

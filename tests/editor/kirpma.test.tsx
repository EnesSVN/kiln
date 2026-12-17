import { useState } from "react";
import { render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { Media, odakKonumu } from "@/lib/Media";
import type { Image } from "@/lib/types";
import { GorselSecici } from "@/puck/fields/ImageField";
import {
  boyutla,
  kirpilabilir,
  oranaGetir,
  oranliKutu,
  pikselKutu,
  tamamiMi,
  tasi,
  TAMAMI,
} from "@/puck/fields/kirpma";
import { fireEvent, screen, waitFor, within } from "./yardimci";

const kirpilan = vi.hoisted(() => ({ kutular: [] as unknown[] }));

vi.mock("@/puck/fields/image-io", async (asil) => ({
  ...(await asil<typeof import("@/puck/fields/image-io")>()),
  kirpilmisGorsel: vi.fn(async (_src: string, kutu: unknown) => {
    kirpilan.kutular.push(kutu);
    return {
      src: "data:image/webp;base64,S0lSUElMRElCMTYwMA==",
      sources: [
        { w: 400, src: "data:image/webp;base64,S0lSUElMRElCNDAw" },
        { w: 800, src: "data:image/webp;base64,S0lSUElMRElCMTYwMA==" },
      ],
    };
  }),
}));

afterEach(() => {
  kirpilan.kutular.length = 0;
  vi.restoreAllMocks();
});

const yakin = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-9);

/* ----------------------------------------------------------- hesap */

test("oranlı çerçeve görselin ortasına sığan en büyük kutu", () => {
  // 1600x900 görselde kare: yükseklik tam, genişlik 900/1600.
  const k = oranliKutu(1, { w: 1600, h: 900 });
  yakin(k.h, 1);
  yakin(k.w, 900 / 1600);
  yakin(k.x, (1 - 900 / 1600) / 2);
  expect(oranliKutu(null, { w: 10, h: 10 })).toEqual(TAMAMI);
  // Aynı orandaki görselde çerçeve bütün görsel.
  expect(tamamiMi(oranliKutu(16 / 9, { w: 1600, h: 900 }))).toBe(true);
});

test("taşıma görselin dışına çıkmıyor, oran değişince çerçeve içeride kalıyor", () => {
  const k = { x: 0.6, y: 0.6, w: 0.3, h: 0.3 };
  expect(tasi(k, 0.5, -1)).toEqual({ ...k, x: 0.7, y: 0 });
  const kare = oranaGetir({ x: 0.5, y: 0, w: 0.5, h: 1 }, 1, { w: 1000, h: 1000 });
  yakin(kare.w, kare.h);
  expect(kare.x + kare.w).toBeLessThanOrEqual(1 + 1e-9);
  expect(kare.y).toBeGreaterThanOrEqual(0);
});

test("köşeden boyutlandırma karşı köşeyi sabit tutuyor ve oranı koruyor", () => {
  const olcu = { w: 2000, h: 1000 };
  // Serbest: sağ alt köşe dışarı çekilince görselin kenarında duruyor.
  const serbest = boyutla({ x: 0.2, y: 0.2, w: 0.4, h: 0.4 }, "se", 1, 1, null, olcu);
  expect(serbest).toEqual({ x: 0.2, y: 0.2, w: 0.8, h: 0.8 });
  // Sol üst köşe: sağ alt sabit.
  const sol = boyutla({ x: 0.2, y: 0.2, w: 0.4, h: 0.4 }, "nw", 0.1, 0.1, null, olcu);
  yakin(sol.x + sol.w, 0.6);
  yakin(sol.y + sol.h, 0.6);
  // Kare (piksel): 2000x1000 görselde kesir oranı w/h = 0.5.
  const kare = boyutla({ x: 0, y: 0, w: 0.25, h: 0.5 }, "se", 0.5, 0, 1, olcu);
  yakin(kare.w / kare.h, 0.5);
  expect(kare.h).toBeLessThanOrEqual(1);
  const p = pikselKutu(kare, olcu);
  expect(p.sw).toBe(p.sh);
  // En küçük kenarın altına inmiyor.
  const ufak = boyutla({ x: 0.5, y: 0.5, w: 0.2, h: 0.2 }, "se", -1, -1, null, olcu);
  expect(ufak.w).toBeCloseTo(0.05);
});

test("yalnızca gömülü piksel görseller kırpılabiliyor", () => {
  expect(kirpilabilir("data:image/webp;base64,AAAA")).toBe(true);
  expect(kirpilabilir("data:image/jpeg;base64,AAAA")).toBe(true);
  expect(kirpilabilir("data:image/svg+xml;base64,AAAA")).toBe(false);
  expect(kirpilabilir("data:image/gif;base64,AAAA")).toBe(false);
  expect(kirpilabilir("https://ornek.com/a.jpg")).toBe(false);
  expect(kirpilabilir("")).toBe(false);
});

/* ----------------------------------------------------------- çıktı */

test("odak noktası çıktıda object-position oluyor; ortada hiç yazılmıyor", () => {
  expect(odakKonumu({ x: 20, y: 75 })).toBe("20% 75%");
  expect(odakKonumu({ x: 50, y: 50 })).toBeUndefined();
  expect(odakKonumu({ x: 140, y: -3 })).toBe("100% 0%");
  expect(odakKonumu({ x: Number.NaN, y: 4 })).toBeUndefined();
  expect(odakKonumu(undefined)).toBeUndefined();

  const odakli = renderToStaticMarkup(
    <Media image={{ src: "/a.webp", alt: "Bahçe", focus: { x: 20, y: 75 } }} className="object-cover" width={4} height={3} />,
  );
  expect(odakli).toContain('style="object-position:20% 75%"');
  const ortada = renderToStaticMarkup(
    <Media image={{ src: "/a.webp", alt: "Bahçe" }} className="object-cover" width={4} height={3} />,
  );
  expect(ortada).not.toContain("style=");
});

/* ----------------------------------------------------------- arayüz */

function Alan({ ilk, kayit }: { ilk: Image; kayit: Image[] }) {
  const [deger, setDeger] = useState<Image>(ilk);
  return (
    <GorselSecici
      value={deger}
      onChange={(v) => {
        kayit.push(v);
        setDeger(v);
      }}
    />
  );
}

const GOMULU: Image = {
  src: "data:image/webp;base64,QUJD",
  alt: "Bahçe kapısı",
  sources: [{ w: 400, src: "data:image/webp;base64,QUJD" }],
  focus: { x: 30, y: 40 },
};

test("kırpma penceresi açılıyor, biçim seçilip çerçeve taşınınca kırpılan görsel alana yazılıyor", async () => {
  const kayit: Image[] = [];
  render(<Alan ilk={GOMULU} kayit={kayit} />);

  fireEvent.click(screen.getByRole("button", { name: "Crop" }));
  const pencere = screen.getByRole("dialog", { name: "Crop image" });
  // Bütün görsel seçiliyken kırpacak bir şey yok.
  const uygula = within(pencere).getByRole("button", { name: "Apply crop" }) as HTMLButtonElement;
  expect(uygula.disabled).toBe(true);

  fireEvent.click(within(pencere).getByRole("button", { name: "Square" }));
  expect(within(pencere).getByRole("button", { name: "Square" }).getAttribute("aria-pressed")).toBe("true");
  // Görsel yüklenmediği için ölçü 1x1: kare tam görsel; köşeden küçültülüyor.
  const kose = within(pencere).getByRole("button", { name: "Resize from the bottom right corner" });
  fireEvent.keyDown(kose, { key: "ArrowLeft", shiftKey: true });
  const cerceve = pencere.querySelector("[data-kirpma-cercevesi]") as HTMLElement;
  fireEvent.keyDown(cerceve, { key: "ArrowRight" });
  expect(cerceve.style.width).toBe(cerceve.style.height);
  expect(uygula.disabled).toBe(false);

  fireEvent.click(uygula);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(kirpilan.kutular).toHaveLength(1);
  const k = kirpilan.kutular[0] as { x: number; w: number; h: number };
  yakin(k.w, 0.9);
  yakin(k.h, 0.9);
  yakin(k.x, 0.01);

  const son = kayit.at(-1)!;
  expect(son.src).toBe("data:image/webp;base64,S0lSUElMRElCMTYwMA==");
  expect(son.sources).toHaveLength(2);
  // Alt metni kalıyor; eski çerçeveye göre seçilen odak gidiyor.
  expect(son.alt).toBe("Bahçe kapısı");
  expect(son.focus).toBeUndefined();
});

test("Esc kırpma penceresini değişiklik yapmadan kapatıyor; adresli görselde Kırp yok", () => {
  const kayit: Image[] = [];
  const { unmount } = render(<Alan ilk={GOMULU} kayit={kayit} />);
  fireEvent.click(screen.getByRole("button", { name: "Crop" }));
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(kayit).toHaveLength(0);
  unmount();

  render(<Alan ilk={{ src: "https://ornek.com/a.jpg", alt: "A" }} kayit={kayit} />);
  expect(screen.queryByRole("button", { name: "Crop" })).toBeNull();
  expect(screen.getByRole("button", { name: "Focal point" })).toBeTruthy();
});

test("odak noktası tıklamayla ve ok tuşlarıyla seçiliyor, Ortala kaldırıyor", () => {
  const kayit: Image[] = [];
  render(<Alan ilk={{ ...GOMULU, focus: undefined }} kayit={kayit} />);
  fireEvent.click(screen.getByRole("button", { name: "Focal point" }));
  const alan = screen.getByRole("button", { name: /^Focal point: 50% across, 50% down/ });

  vi.spyOn(alan, "getBoundingClientRect").mockReturnValue({
    left: 100, top: 50, width: 200, height: 100, right: 300, bottom: 150, x: 100, y: 50, toJSON: () => ({}),
  });
  fireEvent.click(alan, { clientX: 150, clientY: 125 });
  expect(kayit.at(-1)!.focus).toEqual({ x: 25, y: 75 });

  fireEvent.keyDown(alan, { key: "ArrowRight", shiftKey: true });
  expect(kayit.at(-1)!.focus).toEqual({ x: 35, y: 75 });
  expect(alan.getAttribute("aria-label")).toMatch(/^Focal point: 35% across, 75% down/);

  fireEvent.click(screen.getByRole("button", { name: "Center" }));
  expect("focus" in kayit.at(-1)!).toBe(false);
  expect(kayit.at(-1)!.alt).toBe("Bahçe kapısı");
});

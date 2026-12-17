import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Carousel } from "@/blocks/Carousel/Carousel";

// M26: pasif noktalar zeminle neredeyse aynı renkteydi (1.06:1).
// M43: kaydırılan kutudaki canlı bölge hiçbir şey okumuyordu; boş başlık
// boş ad veriyordu; otomatik oynatma fare ya da odak üstündeyken sürüyordu.

const items = [
  { src: "/a.webp", alt: "Bir" },
  { src: "/b.webp", alt: "İki" },
  { src: "/c.webp", alt: "Üç" },
];

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const bolge = (c: HTMLElement) => c.querySelector<HTMLElement>('[role="region"]')!;
const duyuru = (c: HTMLElement) => c.querySelector<HTMLElement>('.sr-only[aria-live="polite"]')!;

test("M43: boş ya da dize olmayan başlıkta bölgenin adı genel ad", () => {
  const { container, rerender } = render(<Carousel title="" items={items} lang="en" />);
  expect(bolge(container).getAttribute("aria-label")).toBe("Image carousel");
  rerender(<Carousel title={(<span>Galeri</span>) as unknown as string} items={items} lang="en" />);
  expect(bolge(container).getAttribute("aria-label")).toBe("Image carousel");
  rerender(<Carousel title="Atölye" items={items} lang="en" />);
  expect(bolge(container).getAttribute("aria-label")).toBe("Atölye");
});

test("M43: slayt duyurusu ayrı canlı bölgede; otomatik oynatmada sessiz", () => {
  const { container, rerender } = render(<Carousel items={items} lang="en" />);
  expect(duyuru(container).textContent).toBe("Slide 1 of 3");
  expect(duyuru(container).className).toContain("sr-only");
  expect(container.querySelector('.flex[aria-live]'), "kayan kutuda canlı bölge yok").toBeNull();
  rerender(<Carousel items={items} lang="en" autoplayMs={3000} />);
  expect(duyuru(container).textContent).toBe("");
});

test("M26: pasif noktalar ikincil metin rengiyle, etkin nokta ana renkle", () => {
  const { container } = render(<Carousel items={items} lang="en" />);
  const noktalar = [...container.querySelectorAll("button[aria-current] > span")];
  expect(noktalar).toHaveLength(3);
  const pasif = noktalar.filter((n) => !n.className.includes("--c-primary"));
  expect(pasif.length).toBe(2);
  for (const n of pasif) {
    expect(n.className).toContain("bg-[var(--c-muted)]");
    expect(n.className).not.toContain("--c-surface");
  }
});

test("M43: otomatik oynatma fare üstündeyken ve odak içerideyken bekliyor", async () => {
  vi.useFakeTimers();
  const kur = vi.spyOn(window, "setInterval");
  const temizle = vi.spyOn(window, "clearInterval");
  const { container } = render(<Carousel items={items} lang="en" autoplayMs={3000} />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  const calisan = () => kur.mock.calls.filter((c) => c[1] === 3000).length - temizle.mock.calls.length;
  expect(calisan(), "otomatik oynatma başladı").toBe(1);

  fireEvent.mouseEnter(bolge(container));
  expect(calisan(), "fare üstünde: durdu").toBe(0);
  fireEvent.mouseLeave(bolge(container));
  expect(calisan(), "fare çıkınca: sürdü").toBe(1);

  fireEvent.focus(bolge(container));
  expect(calisan(), "odak içeride: durdu").toBe(0);
  fireEvent.blur(bolge(container), { relatedTarget: container.querySelector("button") });
  expect(calisan(), "odak içeride bir düğmeye geçti: hâlâ duruyor").toBe(0);
  fireEvent.blur(bolge(container), { relatedTarget: document.body });
  expect(calisan(), "odak dışarı çıktı: sürdü").toBe(1);
});

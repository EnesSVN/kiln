import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Carousel } from "@/blocks/Carousel/Carousel";

// M26: the inactive dots were almost the same colour as the background (1.06:1).
// M43: the live region in the scrolled box read nothing; an empty title
// gave an empty name; autoplay kept going under the mouse or focus.

const items = [
  { src: "/a.webp", alt: "Bir" },
  { src: "/b.webp", alt: "İki" },
  { src: "/c.webp", alt: "Üç" },
];

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const region = (c: HTMLElement) => c.querySelector<HTMLElement>('[role="region"]')!;
const announcement = (c: HTMLElement) => c.querySelector<HTMLElement>('.sr-only[aria-live="polite"]')!;

test("M43: with an empty or non-string title the region's name is the generic name", () => {
  const { container, rerender } = render(<Carousel title="" items={items} lang="en" />);
  expect(region(container).getAttribute("aria-label")).toBe("Image carousel");
  rerender(<Carousel title={(<span>Galeri</span>) as unknown as string} items={items} lang="en" />);
  expect(region(container).getAttribute("aria-label")).toBe("Image carousel");
  rerender(<Carousel title="Atölye" items={items} lang="en" />);
  expect(region(container).getAttribute("aria-label")).toBe("Atölye");
});

test("M43: the slide announcement is in a separate live region; silent during autoplay", () => {
  const { container, rerender } = render(<Carousel items={items} lang="en" />);
  expect(announcement(container).textContent).toBe("Slide 1 of 3");
  expect(announcement(container).className).toContain("sr-only");
  expect(container.querySelector('.flex[aria-live]'), "kayan kutuda canlı bölge yok").toBeNull();
  rerender(<Carousel items={items} lang="en" autoplayMs={3000} />);
  expect(announcement(container).textContent).toBe("");
});

test("M26: pasif noktalar ikincil metin rengiyle, etkin nokta ana renkle", () => {
  const { container } = render(<Carousel items={items} lang="en" />);
  const dots = [...container.querySelectorAll("button[aria-current] > span")];
  expect(dots).toHaveLength(3);
  const inactive = dots.filter((n) => !n.className.includes("--c-primary"));
  expect(inactive.length).toBe(2);
  for (const n of inactive) {
    expect(n.className).toContain("bg-[var(--c-muted)]");
    expect(n.className).not.toContain("--c-surface");
  }
});

test("M43: autoplay waits while the mouse is over it and while focus is inside", async () => {
  vi.useFakeTimers();
  const setIntervalSpy = vi.spyOn(window, "setInterval");
  const clear = vi.spyOn(window, "clearInterval");
  const { container } = render(<Carousel items={items} lang="en" autoplayMs={3000} />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  const running = () => setIntervalSpy.mock.calls.filter((c) => c[1] === 3000).length - clear.mock.calls.length;
  expect(running(), "otomatik oynatma başladı").toBe(1);

  fireEvent.mouseEnter(region(container));
  expect(running(), "fare üstünde: durdu").toBe(0);
  fireEvent.mouseLeave(region(container));
  expect(running(), "fare çıkınca: sürdü").toBe(1);

  fireEvent.focus(region(container));
  expect(running(), "odak içeride: durdu").toBe(0);
  fireEvent.blur(region(container), { relatedTarget: container.querySelector("button") });
  expect(running(), "odak içeride bir düğmeye geçti: hâlâ duruyor").toBe(0);
  fireEvent.blur(region(container), { relatedTarget: document.body });
  expect(running(), "odak dışarı çıktı: sürdü").toBe(1);
});

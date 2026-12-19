import { useState } from "react";
import { render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { Media, focusPosition } from "@/lib/Media";
import type { Image } from "@/lib/types";
import { ImagePicker } from "@/puck/fields/ImageField";
import {
  resizeBox,
  isCroppable,
  fitToRatio,
  ratioBox,
  pixelBox,
  isFull,
  isRename,
  FULL,
} from "@/puck/fields/crop";
import { fireEvent, screen, waitFor, within } from "./helpers";

const cropped = vi.hoisted(() => ({ boxes: [] as unknown[] }));

vi.mock("@/puck/fields/image-io", async (original) => ({
  ...(await original<typeof import("@/puck/fields/image-io")>()),
  croppedImage: vi.fn(async (_src: string, box: unknown) => {
    cropped.boxes.push(box);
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
  cropped.boxes.length = 0;
  vi.restoreAllMocks();
});

const expectClose = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-9);

/* ----------------------------------------------------------- hesap */

test("a ratio frame is the largest box that fits in the middle of the image", () => {
  // Square on a 1600x900 image: full height, width 900/1600.
  const k = ratioBox(1, { w: 1600, h: 900 });
  expectClose(k.h, 1);
  expectClose(k.w, 900 / 1600);
  expectClose(k.x, (1 - 900 / 1600) / 2);
  expect(ratioBox(null, { w: 10, h: 10 })).toEqual(FULL);
  // On an image with the same ratio, the frame is the whole image.
  expect(isFull(ratioBox(16 / 9, { w: 1600, h: 900 }))).toBe(true);
});

test("moving does not go outside the image; when the ratio changes the frame stays inside", () => {
  const k = { x: 0.6, y: 0.6, w: 0.3, h: 0.3 };
  expect(isRename(k, 0.5, -1)).toEqual({ ...k, x: 0.7, y: 0 });
  const frameCount = fitToRatio({ x: 0.5, y: 0, w: 0.5, h: 1 }, 1, { w: 1000, h: 1000 });
  expectClose(frameCount.w, frameCount.h);
  expect(frameCount.x + frameCount.w).toBeLessThanOrEqual(1 + 1e-9);
  expect(frameCount.y).toBeGreaterThanOrEqual(0);
});

test("resizing from a corner keeps the opposite corner fixed and keeps the ratio", () => {
  const size = { w: 2000, h: 1000 };
  // Free: when the bottom-right corner is dragged outwards it stops at the image's edge.
  const free = resizeBox({ x: 0.2, y: 0.2, w: 0.4, h: 0.4 }, "se", 1, 1, null, size);
  expect(free).toEqual({ x: 0.2, y: 0.2, w: 0.8, h: 0.8 });
  // Top-left corner: bottom-right stays fixed.
  const left = resizeBox({ x: 0.2, y: 0.2, w: 0.4, h: 0.4 }, "nw", 0.1, 0.1, null, size);
  expectClose(left.x + left.w, 0.6);
  expectClose(left.y + left.h, 0.6);
  // Square (pixels): on a 2000x1000 image the fraction ratio w/h = 0.5.
  const frameCount = resizeBox({ x: 0, y: 0, w: 0.25, h: 0.5 }, "se", 0.5, 0, 1, size);
  expectClose(frameCount.w / frameCount.h, 0.5);
  expect(frameCount.h).toBeLessThanOrEqual(1);
  const p = pixelBox(frameCount, size);
  expect(p.sw).toBe(p.sh);
  // It does not go below the smallest side.
  const small = resizeBox({ x: 0.5, y: 0.5, w: 0.2, h: 0.2 }, "se", -1, -1, null, size);
  expect(small.w).toBeCloseTo(0.05);
});

test("only embedded pixel images can be cropped", () => {
  expect(isCroppable("data:image/webp;base64,AAAA")).toBe(true);
  expect(isCroppable("data:image/jpeg;base64,AAAA")).toBe(true);
  expect(isCroppable("data:image/svg+xml;base64,AAAA")).toBe(false);
  expect(isCroppable("data:image/gif;base64,AAAA")).toBe(false);
  expect(isCroppable("https://ornek.com/a.jpg")).toBe(false);
  expect(isCroppable("")).toBe(false);
});

/* ----------------------------------------------------------- output */

test("the focal point becomes object-position in the output; the centre is not written at all", () => {
  expect(focusPosition({ x: 20, y: 75 })).toBe("20% 75%");
  expect(focusPosition({ x: 50, y: 50 })).toBeUndefined();
  expect(focusPosition({ x: 140, y: -3 })).toBe("100% 0%");
  expect(focusPosition({ x: Number.NaN, y: 4 })).toBeUndefined();
  expect(focusPosition(undefined)).toBeUndefined();

  const focused = renderToStaticMarkup(
    <Media image={{ src: "/a.webp", alt: "Bahçe", focus: { x: 20, y: 75 } }} className="object-cover" width={4} height={3} />,
  );
  expect(focused).toContain('style="object-position:20% 75%"');
  const midText = renderToStaticMarkup(
    <Media image={{ src: "/a.webp", alt: "Bahçe" }} className="object-cover" width={4} height={3} />,
  );
  expect(midText).not.toContain("style=");
});

/* ----------------------------------------------------------- interface */

function Field({ first, record }: { first: Image; record: Image[] }) {
  const [value, setValue] = useState<Image>(first);
  return (
    <ImagePicker
      value={value}
      onChange={(v) => {
        record.push(v);
        setValue(v);
      }}
    />
  );
}

const EMBEDDED: Image = {
  src: "data:image/webp;base64,QUJD",
  alt: "Bahçe kapısı",
  sources: [{ w: 400, src: "data:image/webp;base64,QUJD" }],
  focus: { x: 30, y: 40 },
};

test("the crop dialog opens; after picking a ratio and moving the frame, the cropped image is written to the field", async () => {
  const record: Image[] = [];
  render(<Field first={EMBEDDED} record={record} />);

  fireEvent.click(screen.getByRole("button", { name: "Crop" }));
  const dialog = screen.getByRole("dialog", { name: "Crop image" });
  // With the whole image selected there is nothing to crop.
  const apply = within(dialog).getByRole("button", { name: "Apply crop" }) as HTMLButtonElement;
  expect(apply.disabled).toBe(true);

  fireEvent.click(within(dialog).getByRole("button", { name: "Square" }));
  expect(within(dialog).getByRole("button", { name: "Square" }).getAttribute("aria-pressed")).toBe("true");
  // The image has not loaded, so the size is 1x1: square is the whole image; shrunk from the corner.
  const radius = within(dialog).getByRole("button", { name: "Resize from the bottom right corner" });
  fireEvent.keyDown(radius, { key: "ArrowLeft", shiftKey: true });
  const frame = dialog.querySelector("[data-crop-frame]") as HTMLElement;
  fireEvent.keyDown(frame, { key: "ArrowRight" });
  expect(frame.style.width).toBe(frame.style.height);
  expect(apply.disabled).toBe(false);

  fireEvent.click(apply);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(cropped.boxes).toHaveLength(1);
  const k = cropped.boxes[0] as { x: number; w: number; h: number };
  expectClose(k.w, 0.9);
  expectClose(k.h, 0.9);
  expectClose(k.x, 0.01);

  const last = record.at(-1)!;
  expect(last.src).toBe("data:image/webp;base64,S0lSUElMRElCMTYwMA==");
  expect(last.sources).toHaveLength(2);
  // The alt text stays; the focus chosen for the old frame goes.
  expect(last.alt).toBe("Bahçe kapısı");
  expect(last.focus).toBeUndefined();
});

test("Esc closes the crop dialog without changes; no Crop for an image linked by address", () => {
  const record: Image[] = [];
  const { unmount } = render(<Field first={EMBEDDED} record={record} />);
  fireEvent.click(screen.getByRole("button", { name: "Crop" }));
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(record).toHaveLength(0);
  unmount();

  render(<Field first={{ src: "https://ornek.com/a.jpg", alt: "A" }} record={record} />);
  expect(screen.queryByRole("button", { name: "Crop" })).toBeNull();
  expect(screen.getByRole("button", { name: "Focal point" })).toBeTruthy();
});

test("the focal point is picked by clicking and with the arrow keys; Centre removes it", () => {
  const record: Image[] = [];
  render(<Field first={{ ...EMBEDDED, focus: undefined }} record={record} />);
  fireEvent.click(screen.getByRole("button", { name: "Focal point" }));
  const field = screen.getByRole("button", { name: /^Focal point: 50% across, 50% down/ });

  vi.spyOn(field, "getBoundingClientRect").mockReturnValue({
    left: 100, top: 50, width: 200, height: 100, right: 300, bottom: 150, x: 100, y: 50, toJSON: () => ({}),
  });
  fireEvent.click(field, { clientX: 150, clientY: 125 });
  expect(record.at(-1)!.focus).toEqual({ x: 25, y: 75 });

  fireEvent.keyDown(field, { key: "ArrowRight", shiftKey: true });
  expect(record.at(-1)!.focus).toEqual({ x: 35, y: 75 });
  expect(field.getAttribute("aria-label")).toMatch(/^Focal point: 35% across, 75% down/);

  fireEvent.click(screen.getByRole("button", { name: "Center" }));
  expect("focus" in record.at(-1)!).toBe(false);
  expect(record.at(-1)!.alt).toBe("Bahçe kapısı");
});

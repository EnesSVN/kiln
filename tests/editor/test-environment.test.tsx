import { expect, test } from "vitest";
import { REF_PREFIX, storeImage, resolveImages } from "@/lib/image-store";

/*
 * M90 (D20): the image store must not carry over between tests. The first
 * test writes an image; when the second test tries to resolve the same
 * reference, it must not find the image. If it did, an image lost in one
 * test would look "rescued" by the previous one.
 */
const IMAGE = "data:image/png;base64," + "QUJD".repeat(40);
let ref: string | null = null;

test("the first test writes an image to storage", async () => {
  const key = await storeImage(IMAGE);
  expect(key).toBeTruthy();
  ref = REF_PREFIX + key;
  const { missing } = await resolveImages({ src: ref });
  expect(missing).toBe(0);
});

test("the next test starts with empty storage", async () => {
  expect(ref).toBeTruthy();
  const { missing } = await resolveImages({ src: ref });
  expect(missing).toBe(1);
});

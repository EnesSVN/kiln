import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Article } from "@/blocks/Blog/Article";

// M28: Yazı bloğunda sıra sayısıyla başlayan cümle paragraf kalıyor; 1'den
// başlamayan gerçek liste numarasını <ol start> ile koruyor.

test("M28: yazı bloğu cümleyi paragraf, listeyi numarasıyla çiziyor", () => {
  const kap = document.createElement("div");
  kap.innerHTML = renderToStaticMarkup(
    <Article body={"19. yüzyılda yapılan bina onarıldı.\n\n3. Boya\n4. Montaj"} />,
  );
  const p = kap.querySelector("p")!;
  expect(p.textContent).toBe("19. yüzyılda yapılan bina onarıldı.");
  const ol = kap.querySelectorAll("ol");
  expect(ol).toHaveLength(1);
  expect(ol[0].getAttribute("start")).toBe("3");
  expect(ol[0].querySelectorAll("li")).toHaveLength(2);
});

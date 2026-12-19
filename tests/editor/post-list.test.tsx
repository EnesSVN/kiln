import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Article } from "@/blocks/Blog/Article";

// M28: in a post block, a sentence starting with an ordinal number stays a
// paragraph; a real list not starting at 1 keeps its numbering with
// <ol start>.

test("M28: the post block draws a sentence as a paragraph and a list with its numbers", () => {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(
    <Article body={"19. yüzyılda yapılan bina onarıldı.\n\n3. Boya\n4. Montaj"} />,
  );
  const p = container.querySelector("p")!;
  expect(p.textContent).toBe("19. yüzyılda yapılan bina onarıldı.");
  const ol = container.querySelectorAll("ol");
  expect(ol).toHaveLength(1);
  expect(ol[0].getAttribute("start")).toBe("3");
  expect(ol[0].querySelectorAll("li")).toHaveLength(2);
});

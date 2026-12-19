import { expect, test } from "vitest";
import { DEMOS } from "@/app/edit/edit-utils";
import { parseSite } from "@/lib/schema";
import { saveSite } from "@/lib/storage";
import type { Site } from "@/lib/types";
import { act, addBlock, openEditor, fireEvent, screen, onCanvas, waitFor, within } from "./helpers";

// M7: edits on the canvas show up in the warnings without a reload.
test("M7: the dead-link warning follows changes on the canvas", async () => {
  await openEditor();
  addBlock("CTA");
  const cta = await onCanvas("CTA");
  // The untouched default link (#contact) does not count as dead: a newly
  // added block must not warn right away.
  await act(() => new Promise((r) => setTimeout(r, 400)));
  expect(screen.queryByText("1 link goes nowhere")).toBeNull();

  // When the user changes the button text, the link becomes theirs: #contact
  // is not on the page, and the warning shows.
  await act(async () => {
    fireEvent.click(cta);
  });
  const input = await waitFor(() => screen.getAllByLabelText("Button text (empty = hidden)")[0]);
  fireEvent.change(input, { target: { value: "Yazın bize" } });
  await waitFor(() => expect(screen.getByText("1 link goes nowhere")).toBeTruthy());

  addBlock("Contact");
  await onCanvas("Contact");
  await waitFor(() => expect(screen.queryByText("1 link goes nowhere")).toBeNull());
});

test("M7: a custom block's usage count updates when it is added to the canvas", async () => {
  const site: Site = {
    ...parseSite(DEMOS.kepenk),
    id: "sayac-site",
    custom: [
      {
        name: "Selam",
        source: `import { Reveal } from "@/lib/Reveal";
export const fields = { title: { type: "text" } };
export default function Selam({ title }: { title: string }) {
  return <section><Reveal>{title}</Reveal></section>;
}
`,
      },
    ],
    pages: [{ slug: "", title: "Home", nodes: [] }],
  };
  saveSite(site);
  await openEditor();
  await waitFor(() => expect(screen.getByTestId("drawer-item:Selam")).toBeTruthy(), { timeout: 15000 });
  fireEvent.click(
    screen
      .getAllByRole("button", { name: "Your blocks" })
      .find((b) => !b.closest("[class*='Drawer']") && !b.closest("[class*='Sidebar']"))!,
  );
  const panel = within(screen.getByRole("complementary", { name: "Your blocks" }));
  expect(panel.getByText("not on any page")).toBeTruthy();

  addBlock("Selam");
  await onCanvas("Selam");
  await waitFor(() => expect(panel.getByText("used 1×")).toBeTruthy());
});

// M10: links without labels (service card, logo) are included in the dead-link warning too.
test("M10: a service card link with no match shows in the warning with the card's name", async () => {
  const site: Site = {
    ...parseSite(DEMOS.kepenk),
    id: "kart-site",
    pages: [
      {
        slug: "",
        title: "Home",
        nodes: [
          {
            id: "svc",
            type: "Services",
            props: {
              title: "Hizmetler",
              items: [
                { icon: "check", title: "Montaj", text: "…", href: "/eski-sayfa" },
                // An empty address means "the card is not clickable"; not a warning.
                { icon: "check", title: "Bakım", text: "…", href: "" },
              ],
            },
          },
          {
            id: "logo",
            type: "LogoStrip",
            props: { items: [{ image: { src: "", alt: "Ortak" }, href: "https://x.dev" }] },
          },
        ],
      },
    ],
  };
  saveSite(site);
  await openEditor();
  await waitFor(() => expect(screen.getByText("1 link goes nowhere")).toBeTruthy());
  expect(screen.getByText("Montaj → /eski-sayfa")).toBeTruthy();
});

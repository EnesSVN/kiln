import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Contact, type ContactProps } from "@/blocks/Contact/Contact";
import { act, addBlock, openEditor, fireEvent, savedSite, screen, onCanvas, waitFor } from "./helpers";

// M9 · M35: a contact form with nowhere to send is not rendered and the
// editor warns; fallback texts and field names are in the site's language.

const base: ContactProps = {
  title: "Contact",
  email: "",
  formAction: "",
  contact: { phone: "", email: "", address: "", hours: "" },
};
const renderBlock = (p: Partial<ContactProps>) => {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(<Contact {...base} {...p} />);
  return container;
};

test("M9: gideceği yer yoksa form hiç basılmıyor", () => {
  expect(renderBlock({}).querySelector("form")).toBeNull();
  // An address made only of spaces is ignored too.
  expect(renderBlock({ email: "  ", formAction: " " }).querySelector("form")).toBeNull();
});

test("M9: form adresi, formun e-postası, iletişim e-postası sırasıyla seçiliyor", () => {
  const service = renderBlock({ formAction: "https://formsubmit.co/a@b.co", email: "x@y.co" }).querySelector("form")!;
  expect(service.getAttribute("action")).toBe("https://formsubmit.co/a@b.co");
  expect(service.getAttribute("enctype")).toBeNull();

  const mail = renderBlock({ email: "x@y.co", contact: { email: "z@y.co" } }).querySelector("form")!;
  expect(mail.getAttribute("action")).toBe("mailto:x@y.co");
  expect(mail.getAttribute("enctype")).toBe("text/plain");

  const contact = renderBlock({ contact: { email: " z@y.co " } }).querySelector("form")!;
  expect(contact.getAttribute("action")).toBe("mailto:z@y.co");
});

test("M35: yedek etiketler ve alan adları sitenin dilinde, boş gönder etiketi adsız düğme üretmiyor", () => {
  const en = renderBlock({ email: "x@y.co", lang: "en", submitLabel: "  ", formLabels: {} });
  expect([...en.querySelectorAll("label span")].map((s) => s.textContent)).toEqual(["Name", "Phone", "Message"]);
  expect([...en.querySelectorAll("input, textarea")].map((e) => e.getAttribute("name"))).toEqual([
    "name",
    "phone",
    "message",
  ]);
  expect(en.querySelector("button")?.textContent).toBe("Send");

  const tr = renderBlock({ email: "x@y.co", lang: "tr-TR", formLabels: { name: "Adınız" } });
  expect([...tr.querySelectorAll("label span")].map((s) => s.textContent)).toEqual(["Adınız", "Telefon", "Mesaj"]);
  expect([...tr.querySelectorAll("input, textarea")].map((e) => e.getAttribute("name"))).toEqual([
    "isim",
    "telefon",
    "mesaj",
  ]);
  expect(tr.querySelector("button")?.textContent).toBe("Gönder");
});

test("M9: çekmeceden eklenen İletişim bloğu için editör uyarıyor, adres girilince uyarı kalkıyor", async () => {
  await openEditor();
  addBlock("Contact");
  const block = await onCanvas("Contact");
  await waitFor(() =>
    expect(screen.getByText("1 contact form has nowhere to send messages")).toBeTruthy(),
  );
  expect(block.querySelector("form")).toBeNull();

  await act(async () => {
    fireEvent.click(block);
  });
  const field = screen.getAllByLabelText(/^Form submit URL/)[0] as HTMLInputElement;
  fireEvent.change(field, { target: { value: "https://formsubmit.co/a@b.co" } });
  const site = await savedSite();
  expect(site.pages[0].nodes[0].props.formAction).toBe("https://formsubmit.co/a@b.co");
  await waitFor(() =>
    expect(screen.queryByText("1 contact form has nowhere to send messages")).toBeNull(),
  );
  await waitFor(() =>
    expect(document.querySelector("[data-puck-component^='Contact-'] form")).toBeTruthy(),
  );
});

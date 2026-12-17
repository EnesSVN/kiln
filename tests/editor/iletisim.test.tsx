import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Contact, type ContactProps } from "@/blocks/Contact/Contact";
import { act, blokEkle, editoruAc, fireEvent, kayitliSite, screen, tuvalde, waitFor } from "./yardimci";

// M9 · M35: İletişim formu gideceği yer yoksa basılmıyor, editör uyarıyor;
// yedek metinler ve alan adları sitenin dilinde.

const temel: ContactProps = {
  title: "Contact",
  email: "",
  formAction: "",
  contact: { phone: "", email: "", address: "", hours: "" },
};
const ciz = (p: Partial<ContactProps>) => {
  const kap = document.createElement("div");
  kap.innerHTML = renderToStaticMarkup(<Contact {...temel} {...p} />);
  return kap;
};

test("M9: gideceği yer yoksa form hiç basılmıyor", () => {
  expect(ciz({}).querySelector("form")).toBeNull();
  // Boşluktan ibaret adres de yok sayılıyor.
  expect(ciz({ email: "  ", formAction: " " }).querySelector("form")).toBeNull();
});

test("M9: form adresi, formun e-postası, iletişim e-postası sırasıyla seçiliyor", () => {
  const servis = ciz({ formAction: "https://formsubmit.co/a@b.co", email: "x@y.co" }).querySelector("form")!;
  expect(servis.getAttribute("action")).toBe("https://formsubmit.co/a@b.co");
  expect(servis.getAttribute("enctype")).toBeNull();

  const posta = ciz({ email: "x@y.co", contact: { email: "z@y.co" } }).querySelector("form")!;
  expect(posta.getAttribute("action")).toBe("mailto:x@y.co");
  expect(posta.getAttribute("enctype")).toBe("text/plain");

  const iletisim = ciz({ contact: { email: " z@y.co " } }).querySelector("form")!;
  expect(iletisim.getAttribute("action")).toBe("mailto:z@y.co");
});

test("M35: yedek etiketler ve alan adları sitenin dilinde, boş gönder etiketi adsız düğme üretmiyor", () => {
  const en = ciz({ email: "x@y.co", lang: "en", gonderEtiketi: "  ", formEtiketleri: {} });
  expect([...en.querySelectorAll("label span")].map((s) => s.textContent)).toEqual(["Name", "Phone", "Message"]);
  expect([...en.querySelectorAll("input, textarea")].map((e) => e.getAttribute("name"))).toEqual([
    "name",
    "phone",
    "message",
  ]);
  expect(en.querySelector("button")?.textContent).toBe("Send");

  const tr = ciz({ email: "x@y.co", lang: "tr-TR", formEtiketleri: { isim: "Adınız" } });
  expect([...tr.querySelectorAll("label span")].map((s) => s.textContent)).toEqual(["Adınız", "Telefon", "Mesaj"]);
  expect([...tr.querySelectorAll("input, textarea")].map((e) => e.getAttribute("name"))).toEqual([
    "isim",
    "telefon",
    "mesaj",
  ]);
  expect(tr.querySelector("button")?.textContent).toBe("Gönder");
});

test("M9: çekmeceden eklenen İletişim bloğu için editör uyarıyor, adres girilince uyarı kalkıyor", async () => {
  await editoruAc();
  blokEkle("Contact");
  const blok = await tuvalde("Contact");
  await waitFor(() =>
    expect(screen.getByText("1 contact form has nowhere to send messages")).toBeTruthy(),
  );
  expect(blok.querySelector("form")).toBeNull();

  await act(async () => {
    fireEvent.click(blok);
  });
  const alan = screen.getAllByLabelText(/^Form submit URL/)[0] as HTMLInputElement;
  fireEvent.change(alan, { target: { value: "https://formsubmit.co/a@b.co" } });
  const site = await kayitliSite();
  expect(site.pages[0].nodes[0].props.formAction).toBe("https://formsubmit.co/a@b.co");
  await waitFor(() =>
    expect(screen.queryByText("1 contact form has nowhere to send messages")).toBeNull(),
  );
  await waitFor(() =>
    expect(document.querySelector("[data-puck-component^='Contact-'] form")).toBeTruthy(),
  );
});

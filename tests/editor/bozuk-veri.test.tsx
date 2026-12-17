import { render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import CurrentPreview from "@/app/preview/current/page";
import { DEMOLAR } from "@/app/edit/edit-utils";
import { blocks } from "@/blocks";
import { BlokSinir } from "@/lib/blok-sinir";
import { bloklariOnar, propsOnar } from "@/lib/blok-onar";
import { parseSite } from "@/lib/schema";
import { saveSite } from "@/lib/storage";
import type { Site } from "@/lib/types";
import { createPuckConfig } from "@/puck/config";
import { editoruAc, fireEvent, kayitliSite, screen, tuvalde, waitFor } from "./yardimci";

afterEach(() => vi.restoreAllMocks());

// M4 · M109: bozuk ya da eksik blok verisi editörü ve önizlemeyi düşürmemeli.

const config = createPuckConfig("en", "en");
const varsayilan = (tip: string) =>
  config.components[tip]?.defaultProps as Record<string, unknown> | undefined;

test("M4: demolarda onarım görünen sayfayı değiştirmiyor ve ikinci kez hiçbir şey yapmıyor", () => {
  for (const [ad, ham] of Object.entries(DEMOLAR)) {
    const site = parseSite(ham);
    const onarilan = bloklariOnar(site, varsayilan);
    expect(bloklariOnar(onarilan, varsayilan), `${ad} kararlı`).toBe(onarilan);
    site.pages.forEach((p, i) =>
      p.nodes.forEach((n, j) => {
        const Blok = blocks[n.type];
        const ciz = (props: Record<string, unknown>) =>
          renderToStaticMarkup(<Blok id={n.id} {...props} lang={site.meta.lang} />);
        expect(ciz(onarilan.pages[i].nodes[j].props), `${ad} ${n.type}`).toBe(ciz(n.props));
      }),
    );
  }
});

test("M4: her blok, bütün alanları bozuk veriyle onarıldıktan sonra çiziliyor ve onarım kararlı", () => {
  const tipler = Object.keys(blocks);
  expect(tipler.length).toBeGreaterThan(20);
  for (const tip of tipler) {
    const v = varsayilan(tip);
    expect(v, tip).toBeTruthy();
    // Her alanın türü yanlış: metin yerine nesne, dizi yerine metin, nesne yerine sayı...
    const bozuk: Record<string, unknown> = {};
    for (const [k, d] of Object.entries(v!)) {
      bozuk[k] = Array.isArray(d) ? "metin" : typeof d === "object" ? 7 : typeof d === "string" ? {} : "x";
    }
    for (const props of [bozuk, {}, { items: [null, "a", { yarim: true }] }]) {
      const onarilan = propsOnar(props, v);
      expect(propsOnar(onarilan, v), `${tip} kararlı`).toBe(onarilan);
      const Blok = blocks[tip];
      expect(() => renderToStaticMarkup(<Blok id="x" {...onarilan} lang="en" />), tip).not.toThrow();
    }
  }
});

test("M4: sayı beklenen metin alanı metne çevriliyor, duyarlı değer ve fazladan anahtar korunuyor", () => {
  const v = { title: "", columns: 3, ekstra: undefined };
  const p = propsOnar({ title: 2026, columns: { base: 1, md: 2 }, benim: "kalsın" }, v);
  expect(p).toEqual({ title: "2026", columns: { base: 1, md: 2 }, benim: "kalsın" });
});

function bozukSite(): Site {
  return {
    ...parseSite(DEMOLAR.kepenk),
    id: "bozuk-site",
    pages: [
      {
        slug: "",
        title: "Home",
        nodes: [
          { id: "FAQ-1", type: "FAQ", props: { title: "SSS", items: "metin" } },
          { id: "CTA-1", type: "CTA", props: { title: "Bize yazın" } },
        ],
      },
    ],
  } as Site;
}

test("M4: items alanı metin olan SSS bloğu editörü kilitlemiyor; onarılıp kaydediliyor", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  saveSite(bozukSite());
  await editoruAc();
  await tuvalde("FAQ");
  await tuvalde("CTA");
  const site = await kayitliSite();
  const faq = site.pages[0].nodes.find((n) => n.type === "FAQ")!;
  expect(Array.isArray(faq.props.items)).toBe(true);
  // Kullanıcının yazdığı başlık korunuyor; bozuk liste örnek sorularla değil boşla değişiyor.
  expect(faq.props.title).toBe("SSS");
  expect(faq.props.items).toEqual([]);
});

test("M109: önizlemede patlayan blok yalnızca kendi yerinde hata gösteriyor", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  // Önizleme onarım yapmıyor (editöre hiç girilmemiş olabilir): sınır şart.
  saveSite(bozukSite());
  render(<CurrentPreview />);
  const uyari = await screen.findByRole("alert");
  expect(uyari.textContent).toContain("FAQ");
  await waitFor(() => expect(document.body.textContent).toContain("Bize yazın"));
});

test("BlokSinir: içindeki bileşen hata atınca iletisi görünüyor", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const Patlayan = () => {
    throw new Error("bozuldu");
  };
  render(
    <BlokSinir ad="Deneme" lang="tr">
      <Patlayan />
    </BlokSinir>,
  );
  expect(screen.getByRole("alert").textContent).toContain("bozuldu");
});

test("M110: önceki açılış kendi bloğunu çizerken bitmediyse bloklar bekletiliyor, istenince çiziliyor", async () => {
  const site = {
    ...bozukSite(),
    custom: [
      {
        name: "Selam",
        source: `import { Reveal } from "@/lib/Reveal";
export const fields = { title: { type: "text" } };
export const defaultProps = { title: "Merhaba" };
export default function Selam({ title }: { title: string }) {
  return <section><Reveal>{title}</Reveal></section>;
}
`,
      },
    ],
    pages: [{ slug: "", title: "Home", nodes: [{ id: "selam-1", type: "Selam", props: { title: "Merhaba dünya" } }] }],
  } as Site;
  saveSite(site);
  // Önceki açılış tuvali kurarken dondu: işaret silinmeden kaldı.
  localStorage.setItem(`kiln:ozel-cizim:${site.id}`, "1");

  await editoruAc();
  await waitFor(() => expect(screen.getByText("Your blocks were paused")).toBeTruthy(), { timeout: 15000 });
  await waitFor(() =>
    expect(document.querySelector("[data-puck-component='selam-1']")?.textContent).toContain("Selam is paused"),
  );
  // İçerik kaybolmadı.
  expect((await kayitliSite()).pages[0].nodes.some((n) => n.id === "selam-1")).toBe(true);

  // "Yine de çiz": blok çiziliyor, işaret bu açılış için yeniden yazılıyor.
  fireEvent.click(screen.getByRole("button", { name: "Draw them anyway" }));
  await waitFor(() =>
    expect(document.querySelector("[data-puck-component='selam-1']")?.textContent).toContain("Merhaba dünya"),
  );
  expect(screen.queryByText("Your blocks were paused")).toBeNull();
  expect(localStorage.getItem(`kiln:ozel-cizim:${site.id}`)).not.toBeNull();
});

test("M110: olağan açılışta işaret tuval ayakta kalınca siliniyor", async () => {
  const site = {
    ...bozukSite(),
    id: "olagan-site",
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
    pages: [{ slug: "", title: "Home", nodes: [{ id: "selam-1", type: "Selam", props: { title: "Merhaba dünya" } }] }],
  } as Site;
  saveSite(site);
  const ekran = await editoruAc();
  await waitFor(
    () => expect(document.querySelector("[data-puck-component='selam-1']")?.textContent).toContain("Merhaba dünya"),
    { timeout: 15000 },
  );
  expect(screen.queryByText("Your blocks were paused")).toBeNull();
  // Editörden çıkmak donma değil: işaret kalmıyor.
  ekran.unmount();
  expect(localStorage.getItem(`kiln:ozel-cizim:${site.id}`)).toBeNull();
});

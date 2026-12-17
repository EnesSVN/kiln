import * as React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import * as blockText from "./block-text";
import * as media from "./Media";
import {
  ozelAlanlariDenetle,
  ozelBlokDenetle,
  ozelRespKullanimi,
  tailwindAdaylari,
} from "./ozel-blok-core.mjs";
import { SCALE } from "./scale.mjs";
import * as responsive from "./responsive";
import * as reveal from "./Reveal";
import * as splitText from "./SplitText";
import * as styles from "./styles";
import type { CustomBlock } from "./types";

/**
 * Kendi bloğunu editörde çalıştırır: .tsx metni -> React bileşeni.
 *
 * STUDIO'YA AİT, çıktıya GİTMEZ. İndirilen projede aynı metin
 * blocks/Custom/<Ad>.tsx dosyası olarak duruyor ve Next onu kendisi
 * derliyor; burada derleyen tarayıcı.
 *
 * Derleyici projede zaten var olan TypeScript (yeni paket yok). Büyük bir
 * dosya olduğu için ancak sitede kendi bloğu varken, ilk kez gerektiğinde
 * yükleniyor. Tailwind de öyle: kendi bloğunun sınıfları studio'nun CSS'inde
 * olmadığından editör onları kendisi üretiyor.
 *
 * Kod kullanıcının kendi tarayıcısında, kendi sitesi için çalışıyor.
 * Başkasından gelen bir dosyada kendi bloğu varsa editör açmadan önce
 * soruyor (app/edit/hooks/useSiteActions · upload).
 */

export type OzelSorun = { kod: string; ayrinti?: string; satir?: number };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type OzelAlanlar = Record<string, any>;

export type DerlenmisBlok = {
  ad: string;
  /** Editördeki görünen ad: kaynağın `label`'ı, yoksa ad. */
  label: string;
  fields: OzelAlanlar;
  defaultProps: Record<string, unknown>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Bilesen: React.ComponentType<any>;
  kaynak: string;
};

export type DerlemeSonucu =
  | { ok: true; blok: DerlenmisBlok; uyarilar: OzelSorun[] }
  | { ok: false; ad: string | null; hatalar: OzelSorun[]; uyarilar: OzelSorun[] };

/** Kendi bloğunun import edebildiği modüllerin editördeki karşılıkları. */
const MODULLER: Record<string, unknown> = {
  react: React,
  "react/jsx-runtime": jsxRuntime,
  "@/lib/Reveal": reveal,
  "@/lib/SplitText": splitText,
  "@/lib/Media": media,
  "@/lib/responsive": responsive,
  "@/lib/styles": styles,
  "@/lib/block-text": blockText,
  "@/lib/types": {},
};

type TS = typeof import("typescript");
let tsYukleniyor: Promise<TS> | null = null;

function typescript(): Promise<TS> {
  tsYukleniyor ??= import("typescript").then(
    (m) => ((m as unknown as { default?: TS }).default ?? m) as TS,
    (err) => {
      // Reddedilen yükleme saklanmasın: bağlantı dönünce yeniden denensin.
      tsYukleniyor = null;
      throw err;
    },
  );
  return tsYukleniyor;
}

const onbellek = new Map<string, Promise<DerlemeSonucu>>();

/**
 * Kaynağı derler ve çalıştırır. Aynı kaynak için aynı sonuç döner
 * (bileşen kimliği değişmesin, tuval her çizimde yeniden kurulmasın).
 */
export function ozelBlokDerle(source: string, yerlesikAdlar: Iterable<string>): Promise<DerlemeSonucu> {
  const adlar = [...yerlesikAdlar];
  const anahtar = `${adlar.length}\u0000${source}`;
  let sonuc = onbellek.get(anahtar);
  if (!sonuc) {
    /*
      Derleyici yüklenemezse (ağ kesik, sürüm değişti) söz reddediliyordu:
      reddedilen söz önbellekte kalıyor, editör bekleyen tuvali hiç
      kurmuyordu. Artık hata bir derleme sonucu; önbellekten çıkarılıyor ki
      sonraki deneme yeniden yüklesin.
    */
    sonuc = derle(source, adlar).catch((err): DerlemeSonucu => {
      onbellek.delete(anahtar);
      return {
        ok: false,
        ad: null,
        hatalar: [{ kod: "yuklenemedi", ayrinti: err instanceof Error ? err.message : String(err) }],
        uyarilar: [],
      };
    });
    onbellek.set(anahtar, sonuc);
  }
  return sonuc;
}

async function derle(source: string, yerlesikAdlar: string[]): Promise<DerlemeSonucu> {
  const denetim = ozelBlokDenetle(source, yerlesikAdlar) as {
    ad: string | null;
    hatalar: OzelSorun[];
    uyarilar: OzelSorun[];
  };
  const { ad, uyarilar } = denetim;
  if (denetim.hatalar.length || !ad) {
    return { ok: false, ad, hatalar: denetim.hatalar, uyarilar };
  }

  const ts = await typescript();
  const cikti = ts.transpileModule(source, {
    fileName: `${ad}.tsx`,
    reportDiagnostics: true,
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  });
  const sozdizimi = (cikti.diagnostics ?? []).map((d) => ({
    kod: "sozdizimi",
    ayrinti: ts.flattenDiagnosticMessageText(d.messageText, "\n"),
    satir:
      d.file && d.start !== undefined ? d.file.getLineAndCharacterOfPosition(d.start).line + 1 : undefined,
  }));
  if (sozdizimi.length) return { ok: false, ad, hatalar: sozdizimi, uyarilar };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const modul: { exports: Record<string, any> } = { exports: {} };
  const iste = (ad: string) => {
    if (!(ad in MODULLER)) throw new Error(`import edilemez: ${ad}`);
    return MODULLER[ad];
  };
  try {
    // Kullanıcının kendi kodu, kendi tarayıcısında (bkz. dosya başı).
    new Function("require", "module", "exports", cikti.outputText)(iste, modul, modul.exports);
  } catch (err) {
    return {
      ok: false,
      ad,
      hatalar: [{ kod: "calismadi", ayrinti: err instanceof Error ? err.message : String(err) }],
      uyarilar,
    };
  }

  const ihrac = modul.exports;
  if (typeof ihrac.default !== "function") {
    return { ok: false, ad, hatalar: [{ kod: "adYok" }], uyarilar };
  }
  const alanHatalari = ozelAlanlariDenetle(ihrac.fields) as OzelSorun[];
  const varsayilan = ihrac.defaultProps;
  if (varsayilan !== undefined && (typeof varsayilan !== "object" || varsayilan === null || Array.isArray(varsayilan))) {
    alanHatalari.push({ kod: "varsayilanNesneDegil" });
  }
  if (alanHatalari.length) return { ok: false, ad, hatalar: alanHatalari, uyarilar };

  return {
    ok: true,
    uyarilar,
    blok: {
      ad,
      label: typeof ihrac.label === "string" && ihrac.label.trim() ? ihrac.label.trim() : ad,
      fields: (ihrac.fields as OzelAlanlar) ?? {},
      defaultProps: (varsayilan as Record<string, unknown>) ?? {},
      Bilesen: ihrac.default,
      kaynak: source,
    },
  };
}

/** Sitenin bütün kendi blokları. Derlenemeyenler `hatali`da, adıyla. */
export async function ozelBloklariDerle(
  bloklar: CustomBlock[] | undefined,
  yerlesikAdlar: Iterable<string>,
): Promise<{ derlenen: DerlenmisBlok[]; hatali: { ad: string; hatalar: OzelSorun[] }[] }> {
  const adlar = [...yerlesikAdlar];
  const sonuclar = await Promise.all((bloklar ?? []).map((b) => ozelBlokDerle(b.source, adlar)));
  const derlenen: DerlenmisBlok[] = [];
  const hatali: { ad: string; hatalar: OzelSorun[] }[] = [];
  sonuclar.forEach((s, i) => {
    if (s.ok) derlenen.push(s.blok);
    else hatali.push({ ad: bloklar![i].name, hatalar: s.hatalar });
  });
  return { derlenen, hatali };
}

let tailwind: Promise<{ build(adaylar: string[]): string }> | null = null;

/**
 * Kendi bloklarının Tailwind sınıfları için CSS.
 *
 * Studio'nun CSS'i derleme sırasında üretiliyor ve kullanıcının sonradan
 * yazdığı sınıfları bilemez. Tailwind'in derleyicisi (projede zaten var)
 * burada, yalnızca kendi bloklarında geçen sınıflar için çalışıyor. Tema
 * değişkenleri studio'nunkiyle aynı (tailwindcss/theme.css).
 */
export async function ozelBlokCss(kaynaklar: string[]): Promise<string> {
  if (!kaynaklar.length) return "";
  tailwind ??= (async () => {
    const [{ compile }, { TAILWIND_TEMA }] = await Promise.all([
      import("tailwindcss"),
      import("@/generated/tailwind-tema.mjs"),
    ]);
    return compile(`${TAILWIND_TEMA}\n@tailwind utilities;`, {});
  })();
  const derleyici = await tailwind;
  const adaylar = new Set(kaynaklar.flatMap((k) => tailwindAdaylari(k) as string[]));
  // resp() sınıfları veriden üretiliyor, kaynakta yazılı değil: kullanılan
  // her önek için bütün basamaklar (studio globals.css'te aynısını yapıyor).
  for (const k of kaynaklar) {
    for (const [, onek] of ozelRespKullanimi(k).kullanim) {
      for (const deger of Object.values(SCALE as Record<string, string>)) {
        for (const kirilim of ["", "md:", "lg:"]) adaylar.add(`${kirilim}${onek}-${deger}`);
      }
    }
  }
  return derleyici.build([...adaylar]);
}

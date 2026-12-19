import * as React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import * as blockText from "./block-text";
import * as media from "./Media";
import {
  checkCustomFields,
  checkCustomBlock,
  customRespUsage,
  tailwindCandidates,
} from "./custom-block-core.mjs";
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

export type CustomIssue = { code: string; detail?: string; line?: number };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type CustomFields = Record<string, any>;

export type CompiledBlock = {
  name: string;
  /** Editördeki görünen ad: kaynağın `label`'ı, yoksa ad. */
  label: string;
  fields: CustomFields;
  defaultProps: Record<string, unknown>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Component: React.ComponentType<any>;
  sourceText: string;
};

export type CompileResult =
  | { ok: true; block: CompiledBlock; warnings: CustomIssue[] }
  | { ok: false; name: string | null; errors: CustomIssue[]; warnings: CustomIssue[] };

/** Kendi bloğunun import edebildiği modüllerin editördeki karşılıkları. */
const MODULES: Record<string, unknown> = {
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
let tsLoading: Promise<TS> | null = null;

function typescript(): Promise<TS> {
  tsLoading ??= import("typescript").then(
    (m) => ((m as unknown as { default?: TS }).default ?? m) as TS,
    (err) => {
      // Reddedilen yükleme saklanmasın: bağlantı dönünce yeniden denensin.
      tsLoading = null;
      throw err;
    },
  );
  return tsLoading;
}

const cache = new Map<string, Promise<CompileResult>>();

/**
 * Kaynağı derler ve çalıştırır. Aynı kaynak için aynı sonuç döner
 * (bileşen kimliği değişmesin, tuval her çizimde yeniden kurulmasın).
 */
export function compileCustomBlock(source: string, builtInNames: Iterable<string>): Promise<CompileResult> {
  const names = [...builtInNames];
  const key = `${names.length}\u0000${source}`;
  let result = cache.get(key);
  if (!result) {
    /*
      Derleyici yüklenemezse (ağ kesik, sürüm değişti) söz reddediliyordu:
      reddedilen söz önbellekte kalıyor, editör bekleyen tuvali hiç
      kurmuyordu. Artık hata bir derleme sonucu; önbellekten çıkarılıyor ki
      sonraki deneme yeniden yüklesin.
    */
    result = compile(source, names).catch((err): CompileResult => {
      cache.delete(key);
      return {
        ok: false,
        name: null,
        errors: [{ code: "loadFailed", detail: err instanceof Error ? err.message : String(err) }],
        warnings: [],
      };
    });
    cache.set(key, result);
  }
  return result;
}

async function compile(source: string, builtInNames: string[]): Promise<CompileResult> {
  const validation = checkCustomBlock(source, builtInNames) as {
    name: string | null;
    errors: CustomIssue[];
    warnings: CustomIssue[];
  };
  const { name, warnings } = validation;
  if (validation.errors.length || !name) {
    return { ok: false, name, errors: validation.errors, warnings };
  }

  const ts = await typescript();
  const output = ts.transpileModule(source, {
    fileName: `${name}.tsx`,
    reportDiagnostics: true,
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  });
  const syntaxErrors = (output.diagnostics ?? []).map((d) => ({
    code: "syntax",
    detail: ts.flattenDiagnosticMessageText(d.messageText, "\n"),
    line:
      d.file && d.start !== undefined ? d.file.getLineAndCharacterOfPosition(d.start).line + 1 : undefined,
  }));
  if (syntaxErrors.length) return { ok: false, name, errors: syntaxErrors, warnings };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const module: { exports: Record<string, any> } = { exports: {} };
  const requireModule = (name: string) => {
    if (!(name in MODULES)) throw new Error(`import edilemez: ${name}`);
    return MODULES[name];
  };
  try {
    // Kullanıcının kendi kodu, kendi tarayıcısında (bkz. dosya başı).
    new Function("require", "module", "exports", output.outputText)(requireModule, module, module.exports);
  } catch (err) {
    return {
      ok: false,
      name,
      errors: [{ code: "runtimeError", detail: err instanceof Error ? err.message : String(err) }],
      warnings,
    };
  }

  const moduleExports = module.exports;
  if (typeof moduleExports.default !== "function") {
    return { ok: false, name, errors: [{ code: "nameMissing" }], warnings };
  }
  const fieldErrors = checkCustomFields(moduleExports.fields) as CustomIssue[];
  const fallback = moduleExports.defaultProps;
  if (fallback !== undefined && (typeof fallback !== "object" || fallback === null || Array.isArray(fallback))) {
    fieldErrors.push({ code: "defaultsNotObject" });
  }
  if (fieldErrors.length) return { ok: false, name, errors: fieldErrors, warnings };

  return {
    ok: true,
    warnings,
    block: {
      name,
      label: typeof moduleExports.label === "string" && moduleExports.label.trim() ? moduleExports.label.trim() : name,
      fields: (moduleExports.fields as CustomFields) ?? {},
      defaultProps: (fallback as Record<string, unknown>) ?? {},
      Component: moduleExports.default,
      sourceText: source,
    },
  };
}

/** Sitenin bütün kendi blokları. Derlenemeyenler `hatali`da, adıyla. */
export async function compileCustomBlocks(
  blocks: CustomBlock[] | undefined,
  builtInNames: Iterable<string>,
): Promise<{ compiled: CompiledBlock[]; failed: { name: string; errors: CustomIssue[] }[] }> {
  const names = [...builtInNames];
  const results = await Promise.all((blocks ?? []).map((b) => compileCustomBlock(b.source, names)));
  const compiled: CompiledBlock[] = [];
  const failed: { name: string; errors: CustomIssue[] }[] = [];
  results.forEach((s, i) => {
    if (s.ok) compiled.push(s.block);
    else failed.push({ name: blocks![i].name, errors: s.errors });
  });
  return { compiled, failed };
}

let tailwind: Promise<{ build(candidates: string[]): string }> | null = null;

/**
 * Kendi bloklarının Tailwind sınıfları için CSS.
 *
 * Studio'nun CSS'i derleme sırasında üretiliyor ve kullanıcının sonradan
 * yazdığı sınıfları bilemez. Tailwind'in derleyicisi (projede zaten var)
 * burada, yalnızca kendi bloklarında geçen sınıflar için çalışıyor. Tema
 * değişkenleri studio'nunkiyle aynı (tailwindcss/theme.css).
 */
export async function customBlockCss(sources: string[]): Promise<string> {
  if (!sources.length) return "";
  tailwind ??= (async () => {
    const [{ compile }, { TAILWIND_THEME }] = await Promise.all([
      import("tailwindcss"),
      import("@/generated/tailwind-theme.mjs"),
    ]);
    return compile(`${TAILWIND_THEME}\n@tailwind utilities;`, {});
  })();
  const compiler = await tailwind;
  const candidates = new Set(sources.flatMap((k) => tailwindCandidates(k) as string[]));
  // resp() sınıfları veriden üretiliyor, kaynakta yazılı değil: kullanılan
  // her önek için bütün basamaklar (studio globals.css'te aynısını yapıyor).
  for (const k of sources) {
    for (const [, prefix] of customRespUsage(k).usage) {
      for (const value of Object.values(SCALE as Record<string, string>)) {
        for (const breakpoint of ["", "md:", "lg:"]) candidates.add(`${breakpoint}${prefix}-${value}`);
      }
    }
  }
  return compiler.build([...candidates]);
}

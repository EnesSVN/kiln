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
 * Runs a custom block in the editor: .tsx text -> React component.
 *
 * BELONGS TO THE STUDIO, does NOT go into the export. In the downloaded
 * project the same text sits as the file blocks/Custom/<Name>.tsx and Next
 * compiles it itself; here the browser compiles it.
 *
 * The compiler is the TypeScript already in the project (no new package).
 * Since it is a large file, it loads only when the site has a custom block,
 * the first time it is needed. Tailwind too: a custom block's classes are
 * not in the studio's CSS, so the editor produces them itself.
 *
 * The code runs in the user's own browser, for their own site. If a file
 * from someone else has a custom block, the editor asks before opening it
 * (app/edit/hooks/useSiteActions · upload).
 */

export type CustomIssue = { code: string; detail?: string; line?: number };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type CustomFields = Record<string, any>;

export type CompiledBlock = {
  name: string;
  /** The display name in the editor: the source's `label`, otherwise the name. */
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

/** The editor's counterparts of the modules a custom block may import. */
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
      // Don't keep a rejected load: try again when the connection comes back.
      tsLoading = null;
      throw err;
    },
  );
  return tsLoading;
}

const cache = new Map<string, Promise<CompileResult>>();

/**
 * Compiles and runs the source. Returns the same result for the same
 * source (so the component identity does not change and the canvas is not
 * set up again on every draw).
 */
export function compileCustomBlock(source: string, builtInNames: Iterable<string>): Promise<CompileResult> {
  const names = [...builtInNames];
  const key = `${names.length}\u0000${source}`;
  let result = cache.get(key);
  if (!result) {
    /*
      If the compiler could not load (network down, version changed) the
      promise was rejected: the rejected promise stayed in the cache and the
      editor never set up the waiting canvas. Now the error is a compile
      result; it is removed from the cache so the next try loads again.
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
    // The user's own code, in their own browser (see the top of the file).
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

/** All the site's custom blocks. The ones that failed to compile are in `failed`, by name. */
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
 * CSS for the custom blocks' Tailwind classes.
 *
 * The studio's CSS is produced at build time and cannot know the classes
 * the user writes later. Tailwind's compiler (already in the project) runs
 * here, only for the classes that appear in custom blocks. The theme
 * variables are the same as the studio's (tailwindcss/theme.css).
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
  // resp() classes are produced from data, not written in the source: all
  // the steps for every prefix used (the studio does the same in
  // globals.css).
  for (const k of sources) {
    for (const [, prefix] of customRespUsage(k).usage) {
      for (const value of Object.values(SCALE as Record<string, string>)) {
        for (const breakpoint of ["", "md:", "lg:"]) candidates.add(`${breakpoint}${prefix}-${value}`);
      }
    }
  }
  return compiler.build([...candidates]);
}
